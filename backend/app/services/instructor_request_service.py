"""Admin-Approved Instructor Access: business rules and storage.

Lifecycle
---------
    applicant submits  ->  pending  ->  approved   (a User with role=instructor is created now)
                                    ->  rejected   (no User is ever created; the applicant may reapply)

No user account of any kind exists before approval, and no token is issued on submission.
Rows live in `instructor_access_requests` (model: app.models.instructor_access_request,
migration 0006).

Transactions: the repository never commits. The service commits once per action, so a user
row, the request's new status and its audit entry are saved together or not at all.
Side effects (emails, Super Admin notifications) run only AFTER that commit and never raise,
so a mail outage can never undo an approval or rejection.
"""
from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.instructor_access_request import InstructorAccessRequest
from app.models.user import User
from app.schemas.instructor_request import (
    InstructorRequestCounts,
    InstructorRequestCreate,
    InstructorRequestDecision,
    InstructorRequestListResponse,
    InstructorRequestPublicStatus,
    InstructorRequestReject,
    InstructorRequestResponse,
    InstructorRequestReviewer,
    InstructorRequestStatus,
    InstructorRequestSubmitted,
)
from app.services import email_templates
from app.services.audit_service import audit_service
from app.services.auth_service import auth_service
from app.services.email_service import email_service
from app.services.notification_service import notification_service
from app.services.platform_settings_service import get_setting
from app.utils.security import get_password_hash, verify_password

logger = logging.getLogger(__name__)

PENDING = InstructorRequestStatus.pending.value
APPROVED = InstructorRequestStatus.approved.value
REJECTED = InstructorRequestStatus.rejected.value

NOTIFICATION_TYPE = "instructor_request"
SUBMITTED_MESSAGE = (
    "Request received. A Super Admin will review it, and you will be emailed at this address "
    "once a decision is made."
)
PENDING_LOGIN_MESSAGE = (
    "Your instructor access request is currently awaiting Super Admin approval. "
    "You will receive an email once a decision has been made."
)
# Submissions allowed from one IP address per hour (platform setting overrides the default).
RATE_LIMIT_SETTING = "users.instructor_requests_per_hour"
DEFAULT_REQUESTS_PER_HOUR = 5


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ============================================================================ storage
class InstructorRequestRepository:
    """SQLAlchemy queries for instructor_access_requests. Adds/flushes, never commits."""

    def create(self, db: Session, **fields) -> InstructorAccessRequest:
        record = InstructorAccessRequest(status=PENDING, requested_at=_now(), **fields)
        db.add(record)
        db.flush()
        return record

    def get(self, db: Session, request_id: str) -> Optional[InstructorAccessRequest]:
        return db.get(InstructorAccessRequest, request_id)

    def get_for_update(self, db: Session, request_id: str) -> Optional[InstructorAccessRequest]:
        """Row-locked read (SELECT ... FOR UPDATE on PostgreSQL): a second admin deciding the
        same request waits here, then sees it is no longer pending (409)."""
        return (db.query(InstructorAccessRequest)
                .filter(InstructorAccessRequest.id == request_id)
                .with_for_update()
                .populate_existing()
                .first())

    def get_pending_by_email(self, db: Session, email: str) -> Optional[InstructorAccessRequest]:
        return (db.query(InstructorAccessRequest)
                .filter(func.lower(InstructorAccessRequest.email) == email.lower(),
                        InstructorAccessRequest.status == PENDING)
                .first())

    def get_latest_by_email(self, db: Session, email: str) -> Optional[InstructorAccessRequest]:
        return (db.query(InstructorAccessRequest)
                .filter(func.lower(InstructorAccessRequest.email) == email.lower())
                .order_by(InstructorAccessRequest.requested_at.desc())
                .first())

    def count_recent_from_ip(self, db: Session, ip: str, since: datetime) -> int:
        return (db.query(func.count(InstructorAccessRequest.id))
                .filter(InstructorAccessRequest.request_ip == ip,
                        InstructorAccessRequest.requested_at >= since)
                .scalar() or 0)

    def search(self, db: Session, status_filter: Optional[str], query: Optional[str],
               oldest_first: bool, offset: int, limit: int) -> Tuple[List[InstructorAccessRequest], int]:
        q = db.query(InstructorAccessRequest)
        if status_filter:
            q = q.filter(InstructorAccessRequest.status == status_filter)
        if query:
            escaped = query.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            like = f"%{escaped}%"
            q = q.filter(or_(func.lower(InstructorAccessRequest.full_name).like(like, escape="\\"),
                             func.lower(InstructorAccessRequest.email).like(like, escape="\\")))
        total = q.count()
        order = InstructorAccessRequest.requested_at.asc() if oldest_first else InstructorAccessRequest.requested_at.desc()
        rows = q.order_by(order, InstructorAccessRequest.id).offset(offset).limit(limit).all()
        return rows, total

    def counts(self, db: Session) -> InstructorRequestCounts:
        rows = (db.query(InstructorAccessRequest.status, func.count(InstructorAccessRequest.id))
                .group_by(InstructorAccessRequest.status).all())
        found = dict(rows)
        return InstructorRequestCounts(**{s: int(found.get(s, 0)) for s in (PENDING, APPROVED, REJECTED)})


# ============================================================================ service
class InstructorRequestService:
    def __init__(self, repository: Optional[InstructorRequestRepository] = None) -> None:
        self.repo = repository or InstructorRequestRepository()

    # ------------------------------------------------------------------ public
    def submit(self, db: Session, data: InstructorRequestCreate,
               ip: Optional[str] = None) -> InstructorRequestSubmitted:
        if not get_setting(db, "users.allow_public_registration", True):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Public registration is currently disabled")
        if not get_setting(db, "users.allow_instructor_self_signup", True):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Instructor applications are currently closed")
        self._check_rate_limit(db, ip)
        auth_service.check_new_password(db, data.password)  # admin-configurable minimum -> 422

        if auth_service.get_user_by_email(db, data.email):
            raise HTTPException(status.HTTP_409_CONFLICT,
                                "An account with this email already exists. Please sign in instead.")
        if self.repo.get_pending_by_email(db, data.email):
            raise HTTPException(status.HTTP_409_CONFLICT,
                                "A request for this email is already awaiting review. "
                                "You will be emailed once a decision is made.")
        latest = self.repo.get_latest_by_email(db, data.email)
        if latest is not None and latest.status == REJECTED and not latest.can_reapply:
            raise HTTPException(status.HTTP_409_CONFLICT,
                                "This email cannot submit another instructor request.")

        try:
            record = self.repo.create(
                db,
                full_name=data.full_name,
                email=data.email,
                password_hash=get_password_hash(data.password),
                qualification=data.qualification,
                teaching_experience=data.teaching_experience,
                portfolio_url=str(data.portfolio_url) if data.portfolio_url else None,
                request_ip=(ip or None) and ip[:45],
            )
            audit_service.log(db, None, "instructor_request.submitted", "instructor_request", record.id,
                              {"email": record.email})
            db.commit()
        except IntegrityError:
            # Two submissions for the same email at the same moment: the partial unique
            # index lets exactly one through.
            db.rollback()
            raise HTTPException(status.HTTP_409_CONFLICT,
                                "A request for this email is already awaiting review.")
        except Exception:
            db.rollback()
            logger.exception("Could not save instructor request")
            raise

        # ---- after commit: best effort only
        self.send_instructor_request_received(record)
        self.notify_super_admin_new_instructor_request(db, record)
        return InstructorRequestSubmitted(request_id=record.id, status=PENDING, message=SUBMITTED_MESSAGE)

    def public_status(self, db: Session, email: str, password: str) -> InstructorRequestPublicStatus:
        """Status for the applicant. Wrong password and unknown email look identical (404)."""
        record = self.repo.get_latest_by_email(db, email)
        if record is None or not verify_password(password, record.password_hash):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "No instructor request matches these details")
        return InstructorRequestPublicStatus(
            status=record.status,
            submitted_at=record.submitted_at,
            reviewed_at=record.reviewed_at,
            rejection_reason=record.rejection_reason if record.status == REJECTED else None,
            can_reapply=record.status == REJECTED and record.can_reapply,
        )

    def login_block(self, db: Session, email: str, password: str) -> Optional[dict]:
        """Called by /auth/login when NO user matched the email. Returns an explanation for a
        pending or rejected applicant who typed the right password; otherwise None, and the
        caller keeps its generic 401. Never raises: on any error login behaves as before."""
        try:
            record = self.repo.get_latest_by_email(db, email)
        except Exception:
            logger.exception("Instructor request lookup failed during login")
            db.rollback()
            return None
        if record is None or record.status == APPROVED or not verify_password(password, record.password_hash):
            return None
        if record.status == PENDING:
            return {
                "code": "instructor_request_pending",
                "message": PENDING_LOGIN_MESSAGE,
                "submitted_at": record.submitted_at.isoformat() if record.submitted_at else None,
            }
        return {
            "code": "instructor_request_rejected",
            "message": "Your instructor access request was not approved."
                       + (" You may submit a new request." if record.can_reapply else ""),
            "rejection_reason": record.rejection_reason,
            "can_reapply": record.can_reapply,
        }

    # ------------------------------------------------------------------ super admin
    def list(self, db: Session, status_filter: Optional[str], query: Optional[str],
             page: int, limit: int, sort: Optional[str] = None) -> InstructorRequestListResponse:
        q = (query or "").strip() or None
        # Default order: the pending queue oldest first, reviewed requests newest first.
        oldest_first = (sort == "oldest") if sort in ("oldest", "newest") else status_filter == PENDING
        records, total = self.repo.search(db, status_filter, q, oldest_first, (page - 1) * limit, limit)
        reviewers = self._reviewers(db, records)
        return InstructorRequestListResponse(
            items=[self._to_response(r, reviewers) for r in records],
            total=total, page=page, limit=limit,
            total_pages=(total + limit - 1) // limit if total else 0,
        )

    def counts(self, db: Session) -> InstructorRequestCounts:
        return self.repo.counts(db)

    def get(self, db: Session, request_id: str) -> InstructorRequestResponse:
        record = self.repo.get(db, request_id)
        if record is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Instructor request not found")
        return self._to_response(record, self._reviewers(db, [record]))

    def approve(self, db: Session, request_id: str, admin: User, request=None) -> InstructorRequestDecision:
        # Checks before writing: 404/409 leave everything untouched. The row lock taken by
        # get_for_update is held until the commit below.
        record = self._pending_for_update(db, request_id)
        if auth_service.get_user_by_email(db, record.email):
            raise HTTPException(status.HTTP_409_CONFLICT,
                                "A user with this email already exists, so this request cannot be approved. "
                                "It has been left pending.")
        try:
            # The ONLY place an instructor account is created. The stored hash is reused as-is
            # (not hashed again), so the applicant signs in with the password they chose.
            user = User(email=record.email.lower(), full_name=record.full_name,
                        hashed_password=record.password_hash, role="instructor")
            admin_id = admin.id
            db.add(user)
            db.flush()
            with db.no_autoflush:  # all four fields change together (CHECK constraints)
                record.reviewed_by_id = admin_id
                record.reviewed_at = _now()
                record.approved_user_id = user.id
                record.status = APPROVED
            audit_service.log(db, admin, "instructor_request.approved", "instructor_request", record.id,
                              {"email": record.email, "user_id": user.id}, request)
            db.commit()
        except IntegrityError:
            db.rollback()  # e.g. the email was registered a moment ago (users.email is unique)
            raise HTTPException(status.HTTP_409_CONFLICT,
                                "A user with this email already exists, so this request cannot be approved.")
        except Exception:
            db.rollback()
            logger.exception("Approving instructor request %s failed; rolled back", request_id)
            raise

        email_status = self._email_status(self.send_instructor_approval(record))
        return InstructorRequestDecision(
            request=self._to_response(record, {admin.id: admin}),
            email_sent=email_status == "sent",
            email_status=email_status,
            message="Request approved. The instructor account has been created." + self._email_note(email_status),
        )

    def reject(self, db: Session, request_id: str, body: InstructorRequestReject, admin: User,
               request=None) -> InstructorRequestDecision:
        record = self._pending_for_update(db, request_id)
        admin_id = admin.id
        try:
            with db.no_autoflush:  # all fields change together (CHECK constraints)
                record.rejection_reason = body.reason
                record.can_reapply = body.can_reapply
                record.reviewed_by_id = admin_id
                record.reviewed_at = _now()
                record.status = REJECTED
            audit_service.log(db, admin, "instructor_request.rejected", "instructor_request", record.id,
                              {"email": record.email, "reason": body.reason}, request)
            db.commit()
        except Exception:
            db.rollback()
            logger.exception("Rejecting instructor request %s failed; rolled back", request_id)
            raise

        email_status = self._email_status(self.send_instructor_rejection(record))
        return InstructorRequestDecision(
            request=self._to_response(record, {admin.id: admin}),
            email_sent=email_status == "sent",
            email_status=email_status,
            message="Request rejected." + self._email_note(email_status),
        )

    # ------------------------------------------------------------------ side effects
    # Each is safe to call after a commit: failures are logged, never raised.
    def send_instructor_request_received(self, record: InstructorAccessRequest) -> bool:
        return self._safe_email(email_service.send_instructor_request_received, record.email, record.full_name)

    def send_instructor_approval(self, record: InstructorAccessRequest) -> bool:
        return self._safe_email(email_service.send_instructor_approval, record.email, record.full_name)

    def send_instructor_rejection(self, record: InstructorAccessRequest) -> bool:
        return self._safe_email(email_service.send_instructor_rejection, record.email, record.full_name,
                                record.rejection_reason or "", record.can_reapply)

    def notify_super_admin_new_instructor_request(self, db: Session, record: InstructorAccessRequest) -> int:
        """In-app notification for every active Super Admin. Returns how many were created."""
        try:
            admin_ids = [u.id for u in db.query(User).filter(User.role == "super_admin").all() if u.is_active]
            content = email_templates.super_admin_new_request_notification(
                record.full_name, record.email, record.submitted_at)
            return notification_service.notify_many(
                db, admin_ids, NOTIFICATION_TYPE, content["title"], content["message"], content["link_url"],
                {"instructor_request_id": record.id, "email": record.email,
                 "submitted_at": record.submitted_at.isoformat()},
            )
        except Exception:
            logger.exception("Could not notify Super Admins about instructor request %s", record.id)
            db.rollback()
            return 0

    # ------------------------------------------------------------------ helpers
    def _check_rate_limit(self, db: Session, ip: Optional[str]) -> None:
        if not ip:
            return
        limit = int(get_setting(db, RATE_LIMIT_SETTING, DEFAULT_REQUESTS_PER_HOUR) or 0)
        if limit <= 0:
            return
        if self.repo.count_recent_from_ip(db, ip[:45], _now() - timedelta(hours=1)) >= limit:
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                                "Too many instructor requests from this network. Please try again in an hour.")

    def _pending_for_update(self, db: Session, request_id: str) -> InstructorAccessRequest:
        record = self.repo.get_for_update(db, request_id)
        if record is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Instructor request not found")
        if record.status != PENDING:
            # The row lock is released when the request's session closes.
            raise HTTPException(status.HTTP_409_CONFLICT, f"This request has already been {record.status}.")
        return record

    @staticmethod
    def _email_status(sent: bool) -> str:
        """'sent' only for real delivery; 'logged' when the console/memory backend kept it."""
        if not sent:
            return "failed"
        return "sent" if email_service.describe()["delivers_real_email"] else "logged"

    @staticmethod
    def _email_note(email_status: str) -> str:
        return {
            "sent": " The applicant has been emailed.",
            "logged": " Email delivery is off on this server (development mode); the email was written to the server log.",
            "failed": " The email to the applicant could not be sent.",
        }[email_status]

    @staticmethod
    def _safe_email(fn, *args) -> bool:
        try:
            return bool(fn(*args))
        except Exception:
            logger.exception("Instructor request email failed (%s)", getattr(fn, "__name__", fn))
            return False

    @staticmethod
    def _reviewers(db: Session, records) -> dict:
        ids = {r.reviewed_by_id for r in records if r.reviewed_by_id}
        if not ids:
            return {}
        return {u.id: u for u in db.query(User).filter(User.id.in_(ids)).all()}

    @staticmethod
    def _to_response(r: InstructorAccessRequest, reviewers: dict) -> InstructorRequestResponse:
        reviewer = None
        if r.reviewed_by_id:
            admin = reviewers.get(r.reviewed_by_id)
            reviewer = InstructorRequestReviewer(
                id=r.reviewed_by_id,
                full_name=admin.full_name if admin else None,
                email=admin.email if admin else None,
            )
        return InstructorRequestResponse(
            id=r.id, full_name=r.full_name, email=r.email, qualification=r.qualification,
            teaching_experience=r.teaching_experience, portfolio_url=r.portfolio_url,
            status=r.status, submitted_at=r.submitted_at, reviewed_at=r.reviewed_at,
            reviewed_by=reviewer, rejection_reason=r.rejection_reason,
            can_reapply=r.can_reapply, approved_user_id=r.approved_user_id,
        )


instructor_request_service = InstructorRequestService()
