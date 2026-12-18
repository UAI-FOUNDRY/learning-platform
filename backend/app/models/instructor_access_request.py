"""Instructor access requests (Admin-Approved Instructor Access).

An applicant's request to teach. No `users` row exists until a Super Admin approves it;
the approval copies `password_hash` into the new user, so the applicant signs in with the
password they chose. Rejected requests are kept (an applicant may have several over time),
but at most ONE pending request per email can exist: enforced by a partial unique index on
lower(email), which also makes concurrent duplicate submissions fail safely.
"""
import uuid
from datetime import datetime

from sqlalchemy import Boolean, CheckConstraint, Column, DateTime, ForeignKey, Index, String, Text, func, text
from sqlalchemy.orm import synonym

from app.database.connection import Base

REQUEST_STATUSES = ("pending", "approved", "rejected")


class InstructorAccessRequest(Base):
    __tablename__ = "instructor_access_requests"
    __table_args__ = (
        CheckConstraint("status IN ('pending', 'approved', 'rejected')", name="ck_instructor_access_requests_status"),
        CheckConstraint(
            "status <> 'rejected' OR (rejection_reason IS NOT NULL AND length(trim(rejection_reason)) > 0)",
            name="ck_instructor_access_requests_rejection_reason",
        ),
        CheckConstraint(
            "status = 'pending' OR reviewed_at IS NOT NULL",
            name="ck_instructor_access_requests_reviewed_at",
        ),
        # One open request per email (case-insensitive). Old approved/rejected rows don't count.
        Index(
            "uq_instructor_access_requests_pending_email",
            func.lower(text("email")),
            unique=True,
            postgresql_where=text("status = 'pending'"),
            sqlite_where=text("status = 'pending'"),
        ),
        Index("ix_instructor_access_requests_email_lower", func.lower(text("email"))),
        Index("ix_instructor_access_requests_status_requested_at", "status", "requested_at"),
        Index("ix_instructor_access_requests_request_ip_requested_at", "request_ip", "requested_at"),
    )

    id = Column(String(64), primary_key=True, default=lambda: str(uuid.uuid4()))
    full_name = Column(String(255), nullable=False)
    email = Column(String(255), nullable=False)  # stored lower-case
    password_hash = Column(String(255), nullable=False)  # never returned by the API
    qualification = Column(String(200), nullable=False)
    teaching_experience = Column(Text, nullable=False)
    portfolio_url = Column(String(2048), nullable=True)
    status = Column(String(16), nullable=False, default="pending", server_default="pending")
    requested_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow,
                          server_default=func.now())
    reviewed_by_id = Column(String(64), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    rejection_reason = Column(Text, nullable=True)
    can_reapply = Column(Boolean, nullable=False, default=True, server_default=text("true"))
    approved_user_id = Column(String(64), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    request_ip = Column(String(45), nullable=True)  # for submission rate limiting
    created_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow, server_default=func.now())
    updated_at = Column(DateTime(timezone=True), nullable=False, default=datetime.utcnow,
                        onupdate=datetime.utcnow, server_default=func.now())

    # The service layer calls the submission time `submitted_at`.
    submitted_at = synonym("requested_at")
