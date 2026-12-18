"""Request/response contracts for Admin-Approved Instructor Access.

The password is accepted on submission only. It is hashed by the service before it reaches
storage and is never part of any response model.
"""
from datetime import datetime
from enum import Enum
from typing import List, Literal, Optional

from pydantic import Field, HttpUrl, field_validator, model_validator

from app.schemas.common import BaseSchema
from app.utils.validators import is_valid_email


class InstructorRequestStatus(str, Enum):
    pending = "pending"
    approved = "approved"
    rejected = "rejected"


def _strip_required(value: str, field: str) -> str:
    cleaned = (value or "").strip()
    if not cleaned:
        raise ValueError(f"{field} is required")
    return cleaned


def _clean_email(value: str) -> str:
    if not is_valid_email(value or ""):
        raise ValueError("Invalid email address format")
    return value.lower().strip()


# ------------------------------------------------------------------ public
class InstructorRequestCreate(BaseSchema):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., max_length=254)
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str
    qualification: str = Field(..., min_length=2, max_length=200,
                               description="Qualification or professional headline")
    teaching_experience: str = Field(..., min_length=20, max_length=3000,
                                     description="Teaching experience, in the applicant's words")
    portfolio_url: Optional[HttpUrl] = Field(None, description="Portfolio or LinkedIn URL (optional)")

    model_config = {"from_attributes": True, "json_schema_extra": {"example": {
        "full_name": "Ada Lovelace",
        "email": "ada@example.com",
        "password": "a-strong-password",
        "confirm_password": "a-strong-password",
        "qualification": "MSc Mathematics · Senior Analyst",
        "teaching_experience": "Five years running programming workshops for 30-200 students.",
        "portfolio_url": "https://www.linkedin.com/in/ada",
    }}}

    @field_validator("full_name")
    @classmethod
    def _name(cls, v: str) -> str:
        return _strip_required(v, "Full name")

    @field_validator("qualification")
    @classmethod
    def _qualification(cls, v: str) -> str:
        return _strip_required(v, "Qualification")

    @field_validator("teaching_experience")
    @classmethod
    def _experience(cls, v: str) -> str:
        return _strip_required(v, "Teaching experience")

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        return _clean_email(v)

    @field_validator("portfolio_url", mode="before")
    @classmethod
    def _blank_url(cls, v):
        return None if isinstance(v, str) and not v.strip() else v

    @model_validator(mode="after")
    def _passwords_match(self):
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match")
        return self


class InstructorRequestSubmitted(BaseSchema):
    """Returned by a successful submission. Deliberately carries no token and no user."""
    request_id: str
    status: InstructorRequestStatus = InstructorRequestStatus.pending
    message: str

    model_config = {"json_schema_extra": {"example": {
        "request_id": "5f0c1e8a-2b7d-4c1e-9a0e-3f1d2c4b5a6e",
        "status": "pending",
        "message": "Request received. A Super Admin will review it, and you will be emailed at this "
                   "address once a decision is made.",
    }}}


class InstructorRequestStatusCheck(BaseSchema):
    """Email + password, so the status of a request is only shown to the person who made it."""
    email: str = Field(..., max_length=254)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        return _clean_email(v)


class InstructorRequestPublicStatus(BaseSchema):
    status: InstructorRequestStatus
    submitted_at: datetime
    reviewed_at: Optional[datetime] = None
    rejection_reason: Optional[str] = None
    can_reapply: bool = False


# ------------------------------------------------------------------ super admin
class InstructorRequestReviewer(BaseSchema):
    id: str
    full_name: Optional[str] = None
    email: Optional[str] = None


class InstructorRequestResponse(BaseSchema):
    id: str
    full_name: str
    email: str
    qualification: str
    teaching_experience: str
    portfolio_url: Optional[str] = None
    status: InstructorRequestStatus
    submitted_at: datetime
    reviewed_at: Optional[datetime] = None
    reviewed_by: Optional[InstructorRequestReviewer] = None
    rejection_reason: Optional[str] = None
    can_reapply: bool = True
    approved_user_id: Optional[str] = None


class InstructorRequestListResponse(BaseSchema):
    items: List[InstructorRequestResponse]
    total: int
    page: int
    limit: int
    total_pages: int


class InstructorRequestCounts(BaseSchema):
    pending: int
    approved: int
    rejected: int


class InstructorRequestReject(BaseSchema):
    reason: str = Field(..., min_length=10, max_length=2000,
                        description="Shown to the applicant in the rejection email and on sign-in")
    can_reapply: bool = Field(True, description="Whether the applicant may submit a new request")

    @field_validator("reason")
    @classmethod
    def _reason(cls, v: str) -> str:
        cleaned = _strip_required(v, "Rejection reason")
        if len(cleaned) < 10:
            raise ValueError("Rejection reason must be at least 10 characters")
        return cleaned


class InstructorRequestDecision(BaseSchema):
    """Result of approve/reject: the updated request plus what happened to the email."""
    request: InstructorRequestResponse
    email_sent: bool = Field(..., description="True only when the email was actually delivered")
    email_status: Literal["sent", "logged", "failed"] = Field(
        ..., description="sent = delivered via SMTP; logged = development backend, not delivered; failed")
    message: str
