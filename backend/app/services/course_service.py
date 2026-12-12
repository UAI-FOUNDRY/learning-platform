from datetime import datetime
from typing import Optional, List
from sqlalchemy.orm import Session
from sqlalchemy import func, or_
from fastapi import HTTPException, status
from app.models.course import Course
from app.models.category import Category
from app.models.user import User
from app.models.enrollment import Enrollment
from app.models.certificate import Certificate
from app.models.section import Section
from app.models.lecture import Lecture
from app.schemas.course import CourseCreate, CourseUpdate, CourseStatus
from app.services import course_policy
from app.services.audit_service import audit_service
from app.services.notification_service import notification_service

class CourseService:
    def get_by_id(self, db: Session, course_id: str) -> Optional[Course]:
        if not course_id:
            return None
        return db.query(Course).filter(Course.id == course_id).first()

    def get_course(self, db: Session, course_id: str, current_user: Optional[User] = None) -> Course:
        course = self.get_by_id(db, course_id)
        if not course:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found")

        # Unpublished courses are visible only to Super Admins and the owning instructor.
        # 404 (not 403) so drafts do not leak.
        if course.status.lower() != CourseStatus.PUBLISHED:
            is_admin = current_user is not None and current_user.role == "super_admin"
            is_owner = (
                current_user is not None
                and current_user.role == "instructor"
                and course.instructor_id == current_user.id
            )
            if not (is_admin or is_owner):
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found")

        # Review feedback is only for the instructor and admins.
        if current_user is None or current_user.role == "learner":
            course.review_feedback = None

        return course

    def _get_for_management(self, db: Session, course_id: str) -> Course:
        """Load a course for update/delete; ownership is checked by the caller (403, not 404)."""
        course = self.get_by_id(db, course_id)
        if not course:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found")
        return course

    def list_courses(
        self,
        db: Session,
        skip: int = 0,
        limit: int = 50,
        category_id: Optional[str] = None,
        instructor_id: Optional[str] = None,
        status_filter: Optional[str] = None,
        search: Optional[str] = None,
        current_user: Optional[User] = None,
        level: Optional[str] = None,
        language: Optional[str] = None,
    ) -> List[Course]:

        query = db.query(Course)

        if level:
            query = query.filter(
                func.lower(Course.level) == level.strip().lower()
            )

        if language:
            query = query.filter(
                func.lower(Course.language) == language.strip().lower()
            )

        if category_id:
            query = query.filter(
                Course.category_id == category_id.strip()
            )

        if instructor_id:
            query = query.filter(
                Course.instructor_id == instructor_id.strip()
            )

        # Role-based course visibility.
        if current_user and current_user.role == "super_admin":

            # Super Admin can access all courses.
            if status_filter:
                query = query.filter(
                    func.lower(Course.status) == status_filter.strip().lower()
                )

        elif current_user and current_user.role == "instructor":

            # Instructors can see all published courses
            # and their own unpublished courses.
            query = query.filter(
                or_(
                    func.lower(Course.status) == CourseStatus.PUBLISHED,
                    Course.instructor_id == current_user.id
                )
            )

            if status_filter:
                query = query.filter(
                    func.lower(Course.status) == status_filter.strip().lower()
                )

        else:

            # Anonymous users, learners, legacy admins,
            # and other roles can only see published courses.
            query = query.filter(
                func.lower(Course.status) == CourseStatus.PUBLISHED
            )

        if search:
            term = f"%{search.strip().lower()}%"

            query = query.filter(
                or_(
                    func.lower(Course.title).like(term),
                    func.lower(Course.description).like(term)
                )
            )

        courses = (
            query
            .order_by(Course.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

        if current_user is None or current_user.role == "learner":
            for course in courses:
                course.review_feedback = None

        return courses

    def create_course(self, db: Session, course_in: CourseCreate, current_user: User) -> Course:
        # Role validation
        if current_user.role == "learner":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Learners are not permitted to create courses"
            )

        # Validate category existence
        category = db.query(Category).filter(Category.id == course_in.category_id.strip()).first()
        if not category:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Category with id '{course_in.category_id}' not found"
            )

        # Instructor ownership resolution
        if current_user.role == "instructor":
            # Always assign to authenticated instructor; ignore client attempts to forge instructor_id
            assigned_instructor_id = current_user.id
        elif current_user.role == "super_admin":
            if course_in.instructor_id:
                inst_user = db.query(User).filter(User.id == course_in.instructor_id.strip()).first()
                if not inst_user:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail=f"Instructor with id '{course_in.instructor_id}' not found"
                    )
                assigned_instructor_id = inst_user.id
            else:
                assigned_instructor_id = current_user.id
        else:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions to create courses"
            )

        course = Course(
            title=course_in.title.strip(),
            subtitle=course_in.subtitle.strip() if course_in.subtitle else None,
            description=course_in.description.strip() if course_in.description else None,
            category_id=category.id,
            instructor_id=assigned_instructor_id,
            level=course_in.level,
            language=course_in.language,
            learning_objectives=course_in.learning_objectives,
            prerequisites=course_in.prerequisites,
            status="draft",
        )

        try:
            db.add(course)
            db.commit()
            db.refresh(course)
            return course
        except HTTPException:
            raise
        except Exception:
            db.rollback()
            raise

    def update_course(
        self,
        db: Session,
        course_id: str,
        course_in: CourseUpdate,
        current_user: User
    ) -> Course:
        course = self._get_for_management(db, course_id)

        # Permissions and ownership check
        if current_user.role == "learner":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Learners cannot update courses"
            )
        elif current_user.role == "instructor":
            if course.instructor_id != current_user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Instructors can only update their own courses"
                )
            # Instructors cannot change ownership to another instructor
            if course_in.instructor_id is not None and course_in.instructor_id != current_user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Instructors cannot change course ownership"
                )
        elif current_user.role == "super_admin":
            if course_in.instructor_id is not None:
                inst_user = db.query(User).filter(User.id == course_in.instructor_id.strip()).first()
                if not inst_user:
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail=f"Instructor with id '{course_in.instructor_id}' not found"
                    )
                course.instructor_id = inst_user.id
        else:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions to update course"
            )

        # Review lock: block instructor modifications when course is pending review
        if course.status.lower() == CourseStatus.PENDING_REVIEW and current_user.role == "instructor":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot edit course while it is pending review"
            )

        course_policy.apply_published_edit_policy(db, course, current_user)

        # Category validation if updating category
        if course_in.category_id is not None:
            category = db.query(Category).filter(Category.id == course_in.category_id.strip()).first()
            if not category:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Category with id '{course_in.category_id}' not found"
                )
            course.category_id = category.id

        # Update core fields
        if course_in.title is not None:
            course.title = course_in.title.strip()

        if course_in.subtitle is not None:
            course.subtitle = course_in.subtitle.strip() if course_in.subtitle else None

        if course_in.description is not None:
            course.description = course_in.description.strip() if course_in.description else None

        for field in ("level", "language", "learning_objectives", "prerequisites"):
            if field in course_in.model_fields_set:
                setattr(course, field, getattr(course_in, field))

        course.updated_at = datetime.utcnow()

        try:
            db.commit()
            db.refresh(course)
            return course
        except HTTPException:
            raise
        except Exception:
            db.rollback()
            raise

    def reopen_course(self, db: Session, course_id: str, current_user: User) -> Course:
        course = self.get_by_id(db, course_id)
        if not course:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found")
        return course_policy.reopen_for_editing(db, course, current_user)

    def delete_course(self, db: Session, course_id: str, current_user: User) -> None:
        course = self._get_for_management(db, course_id)

        # Permissions and ownership check
        if current_user.role == "learner":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Learners cannot delete courses"
            )
        elif current_user.role == "instructor":
            if course.instructor_id != current_user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Instructors can only delete their own courses"
                )
        elif current_user.role != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions to delete course"
            )

        # Safe deletion checks: prevent deletion if dependent student records exist
        enrollment_count = db.query(Enrollment).filter(Enrollment.course_id == course.id).count()
        if enrollment_count > 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Cannot delete course '{course.title}' because {enrollment_count} student(s) are enrolled. Please unenroll students first."
            )

        cert_count = db.query(Certificate).filter(Certificate.course_id == course.id).count()
        if cert_count > 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Cannot delete course '{course.title}' because {cert_count} certificate(s) have been issued."
            )

        try:
            db.delete(course)
            db.commit()
        except HTTPException:
            raise
        except Exception:
            db.rollback()
            raise

    def submit_course_for_approval(self, db: Session, course_id: str, current_user: User) -> Course:
        course = self.get_by_id(db, course_id)
        if not course:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Course with id '{course_id}' not found"
            )

        if current_user.role == "learner":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Learners cannot submit courses for approval"
            )
        elif current_user.role == "instructor":
            if course.instructor_id != current_user.id:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Instructors can only submit their own courses"
                )
        elif current_user.role != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions to submit course"
            )

        current_status = course.status.lower()
        if current_status == CourseStatus.PENDING_REVIEW:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Course is already pending review"
            )
        if current_status not in (CourseStatus.DRAFT, CourseStatus.CHANGES_REQUESTED):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot submit course with status '{course.status}' for approval"
            )

        section_count = db.query(Section).filter(Section.course_id == course.id).count()
        if section_count == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot submit course: course must contain at least one section and at least one lecture"
            )

        lecture_count = (
            db.query(Lecture)
            .join(Section, Lecture.section_id == Section.id)
            .filter(Section.course_id == course.id)
            .count()
        )
        if lecture_count == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot submit course: course must contain at least one section and at least one lecture"
            )

        course_policy.log_approval(db, course, current_user, "submitted", current_status, CourseStatus.PENDING_REVIEW)
        course.status = CourseStatus.PENDING_REVIEW
        course.submitted_at = datetime.utcnow()
        course.review_feedback = None
        course.reviewer_id = None
        course.reviewed_at = None
        course.updated_at = datetime.utcnow()

        try:
            db.commit()
            db.refresh(course)
            return course
        except HTTPException:
            raise
        except Exception:
            db.rollback()
            raise

    def list_pending_courses(
        self,
        db: Session,
        skip: int = 0,
        limit: int = 50,
        current_user: Optional[User] = None,
    ) -> List[Course]:
        if not current_user or current_user.role != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Super Admins can access the pending review queue"
            )

        return (
            db.query(Course)
            .filter(func.lower(Course.status) == CourseStatus.PENDING_REVIEW)
            .order_by(Course.submitted_at.asc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    def approve_course(self, db: Session, course_id: str, current_user: User) -> Course:
        if current_user.role != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Super Admins can approve courses"
            )

        course = self.get_by_id(db, course_id)
        if not course:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Course with id '{course_id}' not found"
            )

        if course.instructor_id == current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Instructors cannot approve their own courses"
            )

        if course.status.lower() != CourseStatus.PENDING_REVIEW:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot approve course: course must be in 'pending_review' status, but is '{course.status}'"
            )

        audit_service.log(db, current_user, "course.approved", "course", course.id, {"status": [course.status, "published"]})
        course_policy.log_approval(db, course, current_user, "approved", course.status, CourseStatus.PUBLISHED)
        course.status = CourseStatus.PUBLISHED
        if course.published_at is None:
            course.published_at = datetime.utcnow()
        course.reviewer_id = current_user.id
        course.reviewed_at = datetime.utcnow()
        course.review_feedback = None
        course.updated_at = datetime.utcnow()

        try:
            db.commit()
            db.refresh(course)
            notification_service.notify(db, course.instructor_id, "course_approved", "Course published", "Your course \"%s\" was approved and is now live." % course.title, f"/instructor/courses/{course.id}", {"course_id": course.id})
            return course
        except HTTPException:
            raise
        except Exception:
            db.rollback()
            raise

    def request_changes(self, db: Session, course_id: str, feedback: str, current_user: User) -> Course:
        if current_user.role != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Super Admins can request changes on courses"
            )

        course = self.get_by_id(db, course_id)
        if not course:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Course with id '{course_id}' not found"
            )

        if course.status.lower() != CourseStatus.PENDING_REVIEW:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot request changes: course must be in 'pending_review' status, but is '{course.status}'"
            )

        cleaned_feedback = feedback.strip() if feedback else ""
        if not cleaned_feedback:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Feedback cannot be empty"
            )
        if len(cleaned_feedback) > 2000:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Feedback cannot exceed 2000 characters"
            )

        audit_service.log(db, current_user, "course.changes_requested", "course", course.id, {"status": [course.status, "changes_requested"]})
        course_policy.log_approval(db, course, current_user, "changes_requested", course.status, CourseStatus.CHANGES_REQUESTED, cleaned_feedback)
        course.status = CourseStatus.CHANGES_REQUESTED
        course.review_feedback = cleaned_feedback
        course.reviewer_id = current_user.id
        course.reviewed_at = datetime.utcnow()
        course.updated_at = datetime.utcnow()

        try:
            db.commit()
            db.refresh(course)
            notification_service.notify(db, course.instructor_id, "changes_requested", "Changes requested", "Changes were requested for \"%s\": %s" % (course.title, cleaned_feedback), f"/instructor/courses/{course.id}", {"course_id": course.id})
            return course
        except HTTPException:
            raise
        except Exception:
            db.rollback()
            raise

    def reject_course(self, db: Session, course_id: str, reason: str, current_user: User) -> Course:
        if current_user.role != "super_admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Super Admins can reject courses"
            )

        course = self.get_by_id(db, course_id)
        if not course:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Course with id '{course_id}' not found"
            )

        if course.status.lower() != CourseStatus.PENDING_REVIEW:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot reject course: course must be in 'pending_review' status, but is '{course.status}'"
            )

        cleaned_reason = reason.strip() if reason else ""
        if not cleaned_reason:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Rejection reason cannot be empty"
            )
        if len(cleaned_reason) > 2000:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Rejection reason cannot exceed 2000 characters"
            )

        audit_service.log(db, current_user, "course.rejected", "course", course.id, {"status": [course.status, "rejected"]})
        course_policy.log_approval(db, course, current_user, "rejected", course.status, CourseStatus.REJECTED, cleaned_reason)
        course.status = CourseStatus.REJECTED
        course.review_feedback = cleaned_reason
        course.reviewer_id = current_user.id
        course.reviewed_at = datetime.utcnow()
        course.updated_at = datetime.utcnow()

        try:
            db.commit()
            db.refresh(course)
            notification_service.notify(db, course.instructor_id, "course_rejected", "Course rejected", "\"%s\" was rejected: %s" % (course.title, cleaned_reason), f"/instructor/courses/{course.id}", {"course_id": course.id})
            return course
        except HTTPException:
            raise
        except Exception:
            db.rollback()
            raise

    def approval_history(self, db: Session, course_id: str, current_user: User):
        """Review history of a course: Super Admin sees any, an instructor only their own."""
        from app.models.course_approval_log import CourseApprovalLog
        course = self.get_by_id(db, course_id)
        if not course or (current_user.role == "instructor" and course.instructor_id != current_user.id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Course not found")
        rows = (
            db.query(CourseApprovalLog)
            .filter(CourseApprovalLog.course_id == course.id)
            .order_by(CourseApprovalLog.created_at.asc())
            .all()
        )
        return [
            {
                "id": r.id, "course_id": r.course_id, "actor_id": r.actor_id,
                "actor_name": r.actor.full_name if r.actor else None,
                "action": r.action, "from_status": r.from_status, "to_status": r.to_status,
                "comment": r.comment, "created_at": r.created_at,
            }
            for r in rows
        ]


course_service = CourseService()
