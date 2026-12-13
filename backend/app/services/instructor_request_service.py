"""Admin-Approved Instructor Access: business rules.

Lifecycle
---------
    applicant submits  ->  pending  ->  approved   (a User with role=instructor is created now)
                                    ->  rejected   (no User is ever created)

No user account of any kind exists before approval, and no token is issued on submission.

Storage (STAGE 1 vs STAGE 2)
----------------------------
All rules below are written against `InstructorRequestRepository`. Stage 1 deliberately ships
ONLY `NotConnectedRepository`, which raises `InstructorRequestsUnavailable` (HTTP 503) for every
operation: there is no table yet, and nothing here fakes one. Stage 2 adds the
`instructor_requests` table + a SQLAlchemy repository and swaps it in with
`instructor_request_service.use_repository(...)` (or by changing the default below).
See docs/instructor-access-requests.md for the exact schema needed.

Side effects (emails, Super Admin notifications) run only AFTER `db.commit()` succeeds and
never raise, so a mail outage can never undo an approval or rejection.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import List, Optional, Protocol, Tuple

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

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


# ============================================================================ storage contract
@dataclass
class InstructorRequestRecord:
    """What the repository hands back. Mirrors the Stage 2 `instructor_requests` row."""
    id: str
    full_name: str
    email: str
    password_hash: str
    qualification: str
    teaching_experience: str
    portfolio_url: Optional[str]
    status: str
    submitted_at: datetime
    reviewed_at: Optional[datetime] = None
    reviewed_by_id: Optional[str] = None
    rejection_reason: Optional[str] = None
    can_reapply: bool = True
    approved_user_id: Optional[str] = None


@dataclass
class NewInstructorRequest:
    full_name: str
    email: str
    password_hash: str
    qualification: str
    teaching_experience: str
    portfolio_url: Optional[str]


class InstructorRequestRepository(Protocol):
    """Storage operations. Implementations add/flush on `db` but NEVER commit: the service
    owns the transaction so a request and its audit row are saved together or not at all."""

    def create(self, db: Session, data: NewInstructorRequest) -> InstructorRequestRecord: ...
    def get(self, db: Session, request_id: str) -> Optional[InstructorRequestRecord]: ...
    def get_for_update(self, db: Session, request_id: str) -> Optional[InstructorRequestRecord]:
        """Same as get, but row-locked (SELECT ... FOR UPDATE) so two admins cannot both decide."""
    def get_pending_by_email(self, db: Session, email: str) -> Optional[InstructorRequestRecord]: ...
    def get_latest_by_email(self, db: Session, email: str) -> Optional[InstructorRequestRecord]: ...
    def search(self, db: Session, status: Optional[str], query: Optional[str],
               offset: int, limit: int) -> Tuple[List[InstructorRequestRecord], int]:
        """Newest first for approved/rejected; oldest first for pending (review queue order)."""
    def counts(self, db: Session) -> InstructorRequestCounts: ...
    def mark_approved(self, db: Session, record: InstructorRequestRecord, reviewer: User,
                      user_id: str, at: datetime) -> InstructorRequestRecord: ...
    def mark_rejected(self, db: Session, record: InstructorRequestRecord, reviewer: User,
                      reason: str, can_reapply: bool, at: datetime) -> InstructorRequestRecord: ...


class InstructorRequestsUnavailable(HTTPException):
    """Raised while no storage is connected (Stage 1). Surfaces to clients as HTTP 503."""

    CODE = "instructor_requests_unavailable"

    def __init__(self) -> None:
        super().__init__(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": self.CODE,
                "message": "Instructor access requests are not available yet. Please try again later.",
            },
        )


class NotConnectedRepository:
    """Stage 1 storage: refuses every operation honestly instead of pretending to save."""

    def _unavailable(self, *_args, **_kwargs):
        raise InstructorRequestsUnavailable()

    create = get = get_for_update = get_pending_by_email = get_latest_by_email = _unavailable
    search = counts = mark_approved = mark_rejected = _unavailable


# ============================================================================ service
class InstructorRequestService:
    def __init__(self, repository: Optional[InstructorRequestRepository] = None) -> None:
        self.repo: InstructorRequestRepository = repository or NotConnectedRepository()

    def use_repository(self, repository: InstructorRequestRepository) -> None:
        self.repo = repository

    @property
    def is_connected(self) -> bool:
        return not isinstance(self.repo, NotConnectedRepository)

    # ------------------------------------------------------------------ public
    def submit(self, db: Session, data: InstructorRequestCreate) -> InstructorRequestSubmitted:
        if not get_setting(db, "users.allow_public_registration", True):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Public registration is currently disabled")
        if not get_setting(db, "users.allow_instructor_self_signup", True):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Instructor accounts are created by an administrator")
        auth_service.check_new_password(db, data.password)  # admin-configurable minimum -> 422

        if auth_service.get_user_by_email(db, data.email):
            raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists. Sign in instead.")
        if self.repo.get_pending_by_email(db, data.email):
            raise HTTPException(status.HTTP_409_CONFLICT,
                                "A request for this email is already awaiting review.")
        latest = self.repo.get_latest_by_email(db, data.email)
        if latest and latest.status == REJECTED and not latest.can_reapply:
            raise HTTPException(status.HTTP_409_CONFLICT,
                                "This email cannot submit another instructor request.")

        try:
            record = self.repo.create(db, NewInstructorRequest(
                full_name=data.full_name,
                email=data.email,
                password_hash=get_password_hash(data.password),
                qualification=data.qualification,
                teaching_experience=data.teaching_experience,
                portfolio_url=str(data.portfolio_url) if data.portfolio_url else None,
            ))
            audit_service.log(db, None, "instructor_request.submitted", "instructor_request", record.id,
                              {"email": record.email})
            db.commit()
        except HTTPException:
            db.rollback()
            raise
        except Exception:
            db.rollback()
            # Stage 2: a unique-index race on (email WHERE status='pending') lands here.
            logger.exception("Could not save instructor request for %s", data.email)
            raise

        # ---- after commit: best effort only
        self.send_instructor_request_received(record)
        self.notify_super_admin_new_instructor_request(db, record)
        return InstructorRequestSubmitted(request_id=record.id)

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
        """Called by /auth/login when no user matched. Returns an explanation for a pending or
        rejected applicant who typed the right password, else None (caller keeps its generic 401).

        Never raises: without storage (Stage 1) or on any error, login behaves exactly as before.
        """
        try:
            record = self.repo.get_latest_by_email(db, email)
        except InstructorRequestsUnavailable:
            return None
        except Exception:
            logger.exception("Instructor request lookup failed during login")
            return None
        if record is None or record.status == APPROVED or not verify_password(password, record.password_hash):
            return None
        if record.status == PENDING:
            return {
                "code": "instructor_request_pending",
                "message": "Your instructor access request is awaiting review by a Super Admin. "
                           "You will receive an email once a decision has been made.",
                "submitted_at": record.submitted_at.isoformat(),
            }
        return {
            "code": "instructor_request_rejected",
            "message": "Your instructor access request was not approved.",
            "rejection_reason": record.rejection_reason,
            "can_reapply": record.can_reapply,
        }

    # ------------------------------------------------------------------ super admin
    def list(self, db: Session, status_filter: Optional[str], query: Optional[str],
             page: int, limit: int) -> InstructorRequestListResponse:
        q = (query or "").strip() or None
        records, total = self.repo.search(db, status_filter, q, (page - 1) * limit, limit)
        return InstructorRequestListResponse(
            items=[self._to_response(db, r) for r in records],
            total=total, page=page, limit=limit,
            total_pages=(total + limit - 1) // limit if total else 0,
        )

    def counts(self, db: Session) -> InstructorRequestCounts:
        return self.repo.counts(db)

    def get(self, db: Session, request_id: str) -> InstructorRequestResponse:
        record = self.repo.get(db, request_id)
        if record is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Instructor request not found")
        return self._to_response(db, record)

    def approve(self, db: Session, request_id: str, admin: User, request=None) -> InstructorRequestDecision:
        now = datetime.now(timezone.utc)
        # Checks first (404/409/503 leave the session untouched); the row lock from
        # get_for_update is held until the commit below.
        record = self._pending_for_update(db, request_id)
        if auth_service.get_user_by_email(db, record.email):
            raise HTTPException(status.HTTP_409_CONFLICT,
                                "A user with this email already exists; this request cannot be approved.")
        try:
            # The ONLY place an instructor account is created. The applicant's original
            # password hash is reused, so they sign in with the password they chose.
            user = User(email=record.email, full_name=record.full_name,
                        hashed_password=record.password_hash, role="instructor")
            db.add(user)
            db.flush()
            record = self.repo.mark_approved(db, record, admin, user.id, now)
            audit_service.log(db, admin, "instructor_request.approved", "instructor_request", record.id,
                              {"email": record.email, "user_id": user.id}, request)
            db.commit()
        except Exception:
            db.rollback()
            raise

        sent = self.send_instructor_approval(record)
        return InstructorRequestDecision(
            request=self._to_response(db, record), email_sent=sent,
            message="Request approved. The instructor account has been created."
                    + ("" if sent else " The approval email could not be sent."),
        )

    def reject(self, db: Session, request_id: str, body: InstructorRequestReject, admin: User,
               request=None) -> InstructorRequestDecision:
        now = datetime.now(timezone.utc)
        record = self._pending_for_update(db, request_id)
        try:
            record = self.repo.mark_rejected(db, record, admin, body.reason, body.can_reapply, now)
            audit_service.log(db, admin, "instructor_request.rejected", "instructor_request", record.id,
                              {"email": record.email, "reason": body.reason}, request)
            db.commit()
        except Exception:
            db.rollback()
            raise

        sent = self.send_instructor_rejection(record)
        return InstructorRequestDecision(
            request=self._to_response(db, record), email_sent=sent,
            message="Request rejected." + ("" if sent else " The rejection email could not be sent."),
        )

    # ------------------------------------------------------------------ side effects
    # Each is safe to call after a commit: failures are logged, never raised.
    def send_instructor_request_received(self, record: InstructorRequestRecord) -> bool:
        return self._safe_email(email_service.send_instructor_request_received, record.email, record.full_name)

    def send_instructor_approval(self, record: InstructorRequestRecord) -> bool:
        return self._safe_email(email_service.send_instructor_approval, record.email, record.full_name)

    def send_instructor_rejection(self, record: InstructorRequestRecord) -> bool:
        return self._safe_email(email_service.send_instructor_rejection, record.email, record.full_name,
                                record.rejection_reason or "", record.can_reapply)

    def notify_super_admin_new_instructor_request(self, db: Session, record: InstructorRequestRecord) -> int:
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
    def _pending_for_update(self, db: Session, request_id: str) -> InstructorRequestRecord:
        record = self.repo.get_for_update(db, request_id)
        if record is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Instructor request not found")
        if record.status != PENDING:
            raise HTTPException(status.HTTP_409_CONFLICT, f"This request has already been {record.status}")
        return record

    @staticmethod
    def _safe_email(fn, *args) -> bool:
        try:
            return bool(fn(*args))
        except Exception:
            logger.exception("Instructor request email failed (%s)", getattr(fn, "__name__", fn))
            return False

    @staticmethod
    def _to_response(db: Session, r: InstructorRequestRecord) -> InstructorRequestResponse:
        reviewer = None
        if r.reviewed_by_id:
            admin = auth_service.get_user_by_id(db, r.reviewed_by_id)
            reviewer = InstructorRequestReviewer(
                id=r.reviewed_by_id,
                full_name=admin.full_name if admin else None,
                email=admin.email if admin else None,
            )
        return InstructorRequestResponse(
            id=r.id, full_name=r.full_name, email=r.email, qualification=r.qualification,
            teaching_experience=r.teaching_experience, portfolio_url=r.portfolio_url,
            status=r.status, submitted_at=r.submitted_at, reviewed_at=r.reviewed_at,
            reviewed_by=reviewer, rejection_reason=r.rejection_reason, approved_user_id=r.approved_user_id,
        )


instructor_request_service = InstructorRequestService()
