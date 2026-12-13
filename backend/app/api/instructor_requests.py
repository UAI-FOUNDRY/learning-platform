"""Admin-Approved Instructor Access endpoints.

Public  (prefix /api/v1/instructor-requests)
    POST   /                      submit a request (no account, no token)       201 / 403 / 409 / 422 / 429
    POST   /status                applicant checks their own request             200 / 404 / 422 / 429

Super Admin  (prefix /api/v1/admin/instructor-requests)
    GET    /                      list: ?status=&q=&page=&limit=                  200 / 401 / 403
    GET    /counts                pending/approved/rejected totals (sidebar)      200 / 401 / 403
    GET    /{id}                  full details                                    200 / 401 / 403 / 404
    POST   /{id}/approve          creates the instructor account                  200 / 401 / 403 / 404 / 409
    POST   /{id}/reject           body: {reason, can_reapply}                     200 / 401 / 403 / 404 / 409 / 422
    GET    /email-previews/{name} render an email template (no sending)           200 / 401 / 403 / 404
    POST   /email-previews/{name}/send   send it to the signed-in admin only      200 / 401 / 403 / 404

Storage: table instructor_access_requests (migration 0006). See docs/instructor-access-requests.md.
"""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import HTMLResponse, PlainTextResponse
from sqlalchemy.orm import Session

from app.api.deps import require_role
from app.database.session import get_db
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.instructor_request import (
    InstructorRequestCounts,
    InstructorRequestCreate,
    InstructorRequestDecision,
    InstructorRequestListResponse,
    InstructorRequestPublicStatus,
    InstructorRequestReject,
    InstructorRequestResponse,
    InstructorRequestStatus,
    InstructorRequestStatusCheck,
    InstructorRequestSubmitted,
)
from app.services import email_templates
from app.services.email_service import email_service
from app.services.instructor_request_service import instructor_request_service
from app.services.session_service import session_service

router = APIRouter()
admin_router = APIRouter()

NOT_SUPER_ADMIN = {401: {"description": "Not signed in"},
                   403: {"description": "Signed in, but not a Super Admin"}}


# ------------------------------------------------------------------ public
@router.post("", response_model=InstructorRequestSubmitted, status_code=status.HTTP_201_CREATED,
             responses={403: {"description": "Instructor applications are switched off in platform settings"},
                        409: {"description": "Email already has an account or a pending request"},
                        422: {"description": "Invalid input (field errors, passwords differ, password too short)"},
                        429: {"description": "Too many requests from this network in the last hour"}})
def submit_instructor_request(body: InstructorRequestCreate, request: Request, db: Session = Depends(get_db)):
    """
    Submit an instructor access request. Creates **no** user account and returns **no** token.
    The applicant gets a confirmation email; every Super Admin gets an in-app notification.
    After approval the applicant signs in with the email and password given here.
    """
    return instructor_request_service.submit(db, body, request.client.host if request.client else None)


@router.post("/status", response_model=InstructorRequestPublicStatus,
             responses={404: {"description": "No request matches this email and password"},
                        429: {"description": "Too many failed attempts (shares the login lockout)"}})
def check_instructor_request_status(body: InstructorRequestStatusCheck, db: Session = Depends(get_db)):
    """The applicant's own request status. Requires the password used to apply, so the
    existence of a request cannot be probed by email alone. Shares the login lockout."""
    session_service.assert_not_locked(db, body.email)
    return instructor_request_service.public_status(db, body.email, body.password)


# ------------------------------------------------------------------ super admin
SuperAdmin = Depends(require_role("super_admin"))


@admin_router.get("", response_model=InstructorRequestListResponse, responses=NOT_SUPER_ADMIN)
def list_instructor_requests(
    status_filter: Optional[InstructorRequestStatus] = Query(None, alias="status"),
    q: Optional[str] = Query(None, max_length=200, description="Search applicant name or email"),
    sort: Optional[str] = Query(None, pattern="^(newest|oldest)$",
                                description="By submission date. Default: oldest first for pending, newest first otherwise"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = SuperAdmin,
):
    """Instructor requests, filtered by status and searched by name/email. Pending: oldest first."""
    return instructor_request_service.list(db, status_filter.value if status_filter else None, q, page, limit, sort)


@admin_router.get("/counts", response_model=InstructorRequestCounts, responses=NOT_SUPER_ADMIN)
def instructor_request_counts(db: Session = Depends(get_db), current_user: User = SuperAdmin):
    """Totals per status; `pending` drives the badge in the Super Admin sidebar."""
    return instructor_request_service.counts(db)


TEMPLATES = ("received", "approved", "rejected")


def _render_preview(name: str, admin: User):
    sample_name = admin.full_name or "Sample Applicant"
    if name == "received":
        return email_templates.instructor_request_received(sample_name)
    if name == "approved":
        return email_templates.instructor_request_approved(sample_name)
    if name == "rejected":
        return email_templates.instructor_request_rejected(
            sample_name, "Please add details about courses you have taught and link to sample material.")
    raise HTTPException(status.HTTP_404_NOT_FOUND, f"Unknown template. Use one of: {', '.join(TEMPLATES)}")


@admin_router.get("/email-previews/{name}", response_class=HTMLResponse)
def preview_instructor_email(
    name: str,
    format: str = Query("html", pattern="^(html|text)$"),
    current_user: User = SuperAdmin,
):
    """Renders an instructor email with sample data. Sends nothing and touches no data."""
    email = _render_preview(name, current_user)
    if format == "text":
        return PlainTextResponse(f"Subject: {email.subject}\n\n{email.text}")
    return HTMLResponse(email.html)


@admin_router.post("/email-previews/{name}/send", response_model=MessageResponse)
def send_instructor_email_preview(name: str, current_user: User = SuperAdmin):
    """Sends a sample of the template to **the signed-in admin's own address** through the
    configured EMAIL_BACKEND (console in development), to check real delivery and rendering."""
    email = _render_preview(name, current_user)
    if not email_service.send(current_user.email, f"[Test] {email.subject}", email.text, email.html):
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The email could not be sent. Check the server log.")
    backend = email_service.describe()["backend"]
    return MessageResponse(message=f"Sample sent to {current_user.email} via '{backend}' backend.")


@admin_router.get("/{request_id}", response_model=InstructorRequestResponse,
                  responses={404: {"description": "Unknown request id"}, **NOT_SUPER_ADMIN})
def get_instructor_request(request_id: str, db: Session = Depends(get_db), current_user: User = SuperAdmin):
    """Everything the applicant submitted (never the password)."""
    return instructor_request_service.get(db, request_id)


@admin_router.post("/{request_id}/approve", response_model=InstructorRequestDecision,
                   responses={404: {"description": "Unknown request id"},
                              409: {"description": "Request is no longer pending, or the email is taken"},
                              **NOT_SUPER_ADMIN})
def approve_instructor_request(request_id: str, request: Request, db: Session = Depends(get_db),
                               current_user: User = SuperAdmin):
    """Creates the instructor account (with the applicant's original password) and emails them."""
    return instructor_request_service.approve(db, request_id, current_user, request)


@admin_router.post("/{request_id}/reject", response_model=InstructorRequestDecision,
                   responses={404: {"description": "Unknown request id"},
                              409: {"description": "Request is no longer pending"},
                              422: {"description": "Reason missing or shorter than 10 characters"},
                              **NOT_SUPER_ADMIN})
def reject_instructor_request(request_id: str, body: InstructorRequestReject, request: Request,
                              db: Session = Depends(get_db), current_user: User = SuperAdmin):
    """Rejects with a mandatory reason (min. 10 characters), which is emailed to the applicant."""
    return instructor_request_service.reject(db, request_id, body, current_user, request)
