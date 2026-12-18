"""Admin-Approved Instructor Access, end to end against the real SQLAlchemy storage.

Runs on the suite's isolated in-memory SQLite database (see conftest.py), never a real one.
"""
import uuid

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.connection import Base
from app.models.instructor_access_request import InstructorAccessRequest
from app.models.notification import Notification
from app.models.platform_setting import PlatformSetting
from app.models.security import AuditLog
from app.models.user import User
from app.services.email_service import email_service
from app.services.instructor_request_service import (
    PENDING_LOGIN_MESSAGE,
    SUBMITTED_MESSAGE,
    instructor_request_service,
)
from app.utils.security import verify_password
from tests.factories import PASSWORD, auth, make_user

PUBLIC = "/api/v1/instructor-requests"
ADMIN = "/api/v1/admin/instructor-requests"
LOGIN = "/api/v1/auth/login"
INSTRUCTOR_ONLY = "/api/v1/analytics/instructor"

RECEIVED = "Instructor Access Request Received — LearnSpace"
APPROVED_SUBJECT = "Your Instructor Access Has Been Approved — LearnSpace"
REJECTED_SUBJECT = "Update on Your Instructor Access Request — LearnSpace"


def application(**overrides):
    body = {
        "full_name": "Ada Lovelace",
        "email": f"ada-{uuid.uuid4().hex[:8]}@example.com",
        "password": "Sup3rSecret!",
        "confirm_password": "Sup3rSecret!",
        "qualification": "MSc Mathematics · Analyst",
        "teaching_experience": "Taught programming workshops to 200+ students over five years.",
        "portfolio_url": "https://www.linkedin.com/in/ada",
    }
    body.update(overrides)
    return body


@pytest.fixture(autouse=True)
def _clean_outbox():
    email_service.outbox.clear()
    yield
    email_service.outbox.clear()


@pytest.fixture
def admin(db_session):
    return make_user(db_session, role="super_admin")


def submit(client, **overrides):
    body = application(**overrides)
    res = client.post(PUBLIC, json=body)
    assert res.status_code == 201, res.text
    return body, res.json()["request_id"]


def subjects():
    return [m["subject"] for m in email_service.outbox]


# ================================================================ registration
def test_submit_saves_request_without_account_or_token(client, db_session, admin):
    before = db_session.query(User).count()
    body = application(email="Mixed.Case@Example.com")
    res = client.post(PUBLIC, json=body)
    assert res.status_code == 201
    out = res.json()
    assert out == {"request_id": out["request_id"], "status": "pending", "message": SUBMITTED_MESSAGE}
    assert "token" not in res.text

    assert db_session.query(User).count() == before  # no user of any kind
    row = db_session.get(InstructorAccessRequest, out["request_id"])
    assert row.email == "mixed.case@example.com" and row.status == "pending" and row.requested_at
    assert row.password_hash != body["password"] and verify_password(body["password"], row.password_hash)

    # after commit: confirmation email + one in-app notification per Super Admin + audit row
    assert email_service.outbox[-1]["to"] == "mixed.case@example.com" and subjects() == [RECEIVED]
    note = db_session.query(Notification).filter_by(user_id=admin.id, type="instructor_request").one()
    assert "mixed.case@example.com" in note.message and note.link_url.startswith("/admin/instructor-requests")
    assert "password" not in (note.message + str(note.data)).lower()
    assert db_session.query(AuditLog).filter_by(action="instructor_request.submitted", entity_id=row.id).count() == 1


@pytest.mark.parametrize("override", [
    {"confirm_password": "different-one"},
    {"teaching_experience": "too short"},
    {"qualification": "   "},
    {"portfolio_url": "not a url"},
    {"email": "nope"},
    {"password": "short", "confirm_password": "short"},
])
def test_submit_validation_is_422(client, db_session, override):
    assert client.post(PUBLIC, json=application(**override)).status_code == 422
    assert db_session.query(InstructorAccessRequest).count() == 0


def test_portfolio_is_optional(client):
    submit(client, portfolio_url="")


def test_existing_account_email_is_409(client, db_session):
    user = make_user(db_session)
    res = client.post(PUBLIC, json=application(email=user.email.upper()))
    assert res.status_code == 409 and "sign in" in res.json()["message"].lower()


def test_duplicate_pending_request_is_409_case_insensitive(client, db_session):
    body, _ = submit(client)
    res = client.post(PUBLIC, json=application(email=body["email"].upper()))
    assert res.status_code == 409 and "awaiting review" in res.json()["message"]
    assert db_session.query(InstructorAccessRequest).count() == 1
    assert subjects() == [RECEIVED]  # no second email


def test_database_blocks_two_pending_requests_for_one_email(db_session):
    """The partial unique index is the race-condition guard, independent of the app check."""
    from sqlalchemy.exc import IntegrityError
    fields = dict(full_name="A", password_hash="x", qualification="q", teaching_experience="t" * 20, status="pending")
    db_session.add(InstructorAccessRequest(email="race@example.com", **fields))
    db_session.flush()
    db_session.add(InstructorAccessRequest(email="RACE@example.com", **fields))
    with pytest.raises(IntegrityError):
        db_session.flush()


def test_rate_limit_per_network(client, db_session):
    db_session.add(PlatformSetting(key="users.instructor_requests_per_hour", value=2, category="users"))
    db_session.commit()
    submit(client)
    submit(client)
    res = client.post(PUBLIC, json=application())
    assert res.status_code == 429
    assert db_session.query(InstructorAccessRequest).count() == 2


def test_closed_by_setting(client, db_session):
    db_session.add(PlatformSetting(key="users.allow_instructor_self_signup", value=False, category="users"))
    db_session.commit()
    assert client.post(PUBLIC, json=application()).status_code == 403


def test_learner_registration_unchanged_and_no_direct_instructor_or_admin(client, db_session):
    reg = "/api/v1/auth/register"
    email = f"lea-{uuid.uuid4().hex[:6]}@example.com"
    res = client.post(reg, json={"email": email, "full_name": "Lea", "password": "Password123", "role": "learner"})
    assert res.status_code == 201 and res.json()["role"] == "learner"
    for role in ("instructor", "super_admin"):
        e = f"{role}-{uuid.uuid4().hex[:6]}@example.com"
        r = client.post(reg, json={"email": e, "full_name": "X", "password": "Password123", "role": role})
        assert r.status_code in (403, 422)
        assert db_session.query(User).filter_by(email=e).first() is None


# ================================================================ authorization
def test_admin_endpoints_require_super_admin(client, db_session):
    learner, instructor = make_user(db_session), make_user(db_session, role="instructor")
    for path in (ADMIN, f"{ADMIN}/counts", f"{ADMIN}/some-id"):
        assert client.get(path).status_code == 401
        assert client.get(path, headers=auth(learner)).status_code == 403
        assert client.get(path, headers=auth(instructor)).status_code == 403
    assert client.post(f"{ADMIN}/x/approve").status_code == 401
    assert client.post(f"{ADMIN}/x/approve", headers=auth(instructor)).status_code == 403
    assert client.post(f"{ADMIN}/x/reject", json={"reason": "Not enough detail given"},
                       headers=auth(learner)).status_code == 403


# ================================================================ listing
def test_list_filter_search_sort_paginate_and_counts(client, db_session, admin):
    h = auth(admin)
    ids = [submit(client, full_name=f"Person {i}", email=f"person{i}-{uuid.uuid4().hex[:4]}@example.com")[1]
           for i in range(3)]
    _, special = submit(client, full_name="Grace Hopper", email="grace@navy.example")
    client.post(f"{ADMIN}/{ids[0]}/reject", json={"reason": "Please add sample course material."}, headers=h)

    assert client.get(f"{ADMIN}/counts", headers=h).json() == {"pending": 3, "approved": 0, "rejected": 1}

    pending = client.get(f"{ADMIN}?status=pending", headers=h).json()
    assert pending["total"] == 3 and [i["id"] for i in pending["items"]][0] == ids[1]  # oldest first
    newest = client.get(f"{ADMIN}?status=pending&sort=newest", headers=h).json()
    assert newest["items"][0]["id"] == special

    assert client.get(f"{ADMIN}?q=hopper", headers=h).json()["total"] == 1      # by name
    assert client.get(f"{ADMIN}?q=NAVY.example", headers=h).json()["total"] == 1  # by email
    assert client.get(f"{ADMIN}?q=%25", headers=h).json()["total"] == 0           # % is literal

    page = client.get(f"{ADMIN}?limit=2&page=2", headers=h).json()
    assert page["total"] == 4 and page["total_pages"] == 2 and len(page["items"]) == 2
    assert "password" not in str(page).lower()

    detail = client.get(f"{ADMIN}/{special}", headers=h).json()
    assert detail["teaching_experience"] and detail["portfolio_url"] and "password_hash" not in detail
    assert client.get(f"{ADMIN}/missing", headers=h).status_code == 404


# ================================================================ approval
def test_approve_creates_instructor_with_original_hash(client, db_session, admin):
    body, rid = submit(client)
    original_hash = db_session.get(InstructorAccessRequest, rid).password_hash

    res = client.post(f"{ADMIN}/{rid}/approve", headers=auth(admin))
    assert res.status_code == 200, res.text
    out = res.json()
    assert out["request"]["status"] == "approved" and out["request"]["reviewed_by"]["id"] == admin.id
    assert out["email_status"] == "logged" and out["email_sent"] is False  # memory backend: not delivered

    user = db_session.query(User).filter_by(email=body["email"]).one()
    assert user.role == "instructor" and user.full_name == body["full_name"]
    assert user.hashed_password == original_hash  # reused, not re-hashed
    db_session.expire_all()
    row = db_session.get(InstructorAccessRequest, rid)
    assert row.approved_user_id == user.id and row.reviewed_by_id == admin.id and row.reviewed_at
    assert db_session.query(AuditLog).filter_by(action="instructor_request.approved", entity_id=rid).count() == 1
    assert subjects() == [RECEIVED, APPROVED_SUBJECT]

    # duplicate actions: 409 and no extra email
    assert client.post(f"{ADMIN}/{rid}/approve", headers=auth(admin)).status_code == 409
    assert client.post(f"{ADMIN}/{rid}/reject", json={"reason": "Changed my mind about it"},
                       headers=auth(admin)).status_code == 409
    assert subjects() == [RECEIVED, APPROVED_SUBJECT]
    assert db_session.query(User).filter_by(email=body["email"]).count() == 1


def test_approve_when_email_already_registered_is_409_and_stays_pending(client, db_session, admin):
    body, rid = submit(client)
    make_user(db_session, email=body["email"])  # someone registered as learner meanwhile
    res = client.post(f"{ADMIN}/{rid}/approve", headers=auth(admin))
    assert res.status_code == 409
    db_session.expire_all()
    assert db_session.get(InstructorAccessRequest, rid).status == "pending"
    assert db_session.query(User).filter_by(email=body["email"]).one().role == "learner"


def test_approve_rolls_back_everything_on_failure(monkeypatch):
    """Own database (no outer test transaction), so a real rollback can be observed."""
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    db = Session()
    try:
        boss = User(email="boss@example.com", full_name="Boss", hashed_password="x", role="super_admin")
        req = InstructorAccessRequest(email="fail@example.com", full_name="F", password_hash="h",
                                      qualification="q", teaching_experience="t" * 20, status="pending")
        db.add_all([boss, req])
        db.commit()

        from app.services import instructor_request_service as module

        def explode(*a, **k):
            raise RuntimeError("audit storage down")

        monkeypatch.setattr(module.audit_service, "log", explode)
        with pytest.raises(RuntimeError):
            instructor_request_service.approve(db, req.id, boss)

        check = Session()
        assert check.query(User).filter_by(email="fail@example.com").first() is None
        assert check.get(InstructorAccessRequest, req.id).status == "pending"
        assert check.get(InstructorAccessRequest, req.id).approved_user_id is None
        check.close()
        assert email_service.outbox == []  # nothing committed -> no email
    finally:
        db.close()
        engine.dispose()


def test_email_failure_does_not_undo_approval(client, db_session, admin, monkeypatch):
    body, rid = submit(client)

    def boom(*a, **k):
        raise RuntimeError("smtp down")

    monkeypatch.setattr(email_service, "send_instructor_approval", boom)
    res = client.post(f"{ADMIN}/{rid}/approve", headers=auth(admin))
    assert res.status_code == 200
    assert res.json()["email_status"] == "failed" and "could not be sent" in res.json()["message"]
    assert db_session.query(User).filter_by(email=body["email"]).one().role == "instructor"


# ================================================================ rejection
def test_reject_flow_and_reapply(client, db_session, admin):
    body, rid = submit(client)
    h = auth(admin)
    assert client.post(f"{ADMIN}/{rid}/reject", json={}, headers=h).status_code == 422
    assert client.post(f"{ADMIN}/{rid}/reject", json={"reason": "   short  "}, headers=h).status_code == 422

    reason = "Please include links to course material you have taught."
    res = client.post(f"{ADMIN}/{rid}/reject", json={"reason": reason}, headers=h)
    assert res.status_code == 200 and res.json()["request"]["rejection_reason"] == reason
    assert db_session.query(User).filter_by(email=body["email"]).first() is None
    assert email_service.outbox[-1]["subject"] == REJECTED_SUBJECT and reason in email_service.outbox[-1]["body"]
    assert db_session.query(AuditLog).filter_by(action="instructor_request.rejected", entity_id=rid).count() == 1

    assert client.post(f"{ADMIN}/{rid}/reject", json={"reason": reason}, headers=h).status_code == 409
    assert subjects().count(REJECTED_SUBJECT) == 1

    # reapply: a new pending request, the rejected one is kept
    _, rid2 = submit(client, email=body["email"])
    rows = db_session.query(InstructorAccessRequest).filter_by(email=body["email"]).all()
    assert {r.status for r in rows} == {"rejected", "pending"} and rid2 != rid


def test_reject_without_reapply_blocks_new_request(client, admin):
    body, rid = submit(client)
    client.post(f"{ADMIN}/{rid}/reject", json={"reason": "Not a fit for this platform.", "can_reapply": False},
                headers=auth(admin))
    assert client.post(PUBLIC, json=application(email=body["email"])).status_code == 409


# ================================================================ authentication
def test_login_states(client, db_session, admin):
    # nobody at all -> generic
    ghost = client.post(LOGIN, json={"email": "ghost@example.com", "password": "whatever1"})
    assert ghost.status_code == 401 and ghost.json()["detail"] == "Incorrect email or password"

    body, rid = submit(client)
    creds = {"email": body["email"], "password": body["password"]}

    pending = client.post(LOGIN, json=creds)
    assert pending.status_code == 403 and "access_token" not in pending.text
    assert pending.json()["detail"]["code"] == "instructor_request_pending"
    assert pending.json()["message"] == PENDING_LOGIN_MESSAGE
    wrong = client.post(LOGIN, json={"email": body["email"], "password": "not-the-password"})
    assert wrong.status_code == 401 and wrong.json()["detail"] == "Incorrect email or password"

    reason = "Please add details about your teaching experience."
    client.post(f"{ADMIN}/{rid}/reject", json={"reason": reason}, headers=auth(admin))
    rejected = client.post(LOGIN, json=creds)
    assert rejected.status_code == 403 and "access_token" not in rejected.text
    d = rejected.json()["detail"]
    assert d["code"] == "instructor_request_rejected" and d["rejection_reason"] == reason and d["can_reapply"]
    assert "password_hash" not in rejected.text

    _, rid2 = submit(client, email=body["email"], password="N3wPassword!", confirm_password="N3wPassword!")
    client.post(f"{ADMIN}/{rid2}/approve", headers=auth(admin))
    ok = client.post(LOGIN, json={"email": body["email"], "password": "N3wPassword!"})
    assert ok.status_code == 200
    token = {"Authorization": f"Bearer {ok.json()['access_token']}"}
    assert client.get("/api/v1/auth/me", headers=token).json()["role"] == "instructor"
    assert client.get(INSTRUCTOR_ONLY, headers=token).status_code == 200
    # the old (rejected) password does not work
    assert client.post(LOGIN, json=creds).status_code == 401


def test_learner_cannot_reach_instructor_endpoints(client, db_session):
    learner = make_user(db_session)
    assert client.get(INSTRUCTOR_ONLY, headers=auth(learner)).status_code == 403
    assert client.get(INSTRUCTOR_ONLY).status_code == 401
    assert client.post(LOGIN, json={"email": learner.email, "password": PASSWORD}).status_code == 200


def test_status_check_needs_the_password(client):
    body, _ = submit(client)
    assert client.post(f"{PUBLIC}/status", json={"email": body["email"], "password": "nope"}).status_code == 404
    st = client.post(f"{PUBLIC}/status", json={"email": body["email"], "password": body["password"]}).json()
    assert st["status"] == "pending" and st["rejection_reason"] is None


# ================================================================ email templates
@pytest.mark.parametrize("name,subject", [("received", RECEIVED), ("approved", APPROVED_SUBJECT),
                                          ("rejected", REJECTED_SUBJECT)])
def test_email_preview_and_test_send(client, admin, name, subject):
    h = auth(admin)
    html = client.get(f"{ADMIN}/email-previews/{name}", headers=h)
    assert html.status_code == 200 and "text/html" in html.headers["content-type"] and "LearnSpace" in html.text
    assert client.get(f"{ADMIN}/email-previews/{name}?format=text", headers=h).text.startswith(f"Subject: {subject}")
    assert client.post(f"{ADMIN}/email-previews/{name}/send", headers=h).status_code == 200
    assert email_service.outbox[-1]["to"] == admin.email and email_service.outbox[-1]["html"]


def test_templates_content_and_escaping(monkeypatch):
    from app.config.settings import settings
    from app.services import email_templates as t
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://learn.example.com/")
    approved = t.instructor_request_approved("Ada")
    assert "https://learn.example.com/login" in approved.text and "https://learn.example.com/login" in approved.html
    rejected = t.instructor_request_rejected("<b>Eve</b>", "Needs <script>x</script> samples", can_reapply=True)
    assert "<script>" not in rejected.html and "&lt;script&gt;" in rejected.html
    assert "submit a new request" in rejected.text


def test_smtp_sends_multipart_alternative(monkeypatch):
    import smtplib
    from app.config.settings import settings
    from app.services.email_service import EmailService
    sent = {}

    class FakeSMTP:
        def __init__(self, *a, **k): pass
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def starttls(self, context=None): pass
        def login(self, *a): pass
        def send_message(self, msg): sent["msg"] = msg

    monkeypatch.setattr(smtplib, "SMTP", FakeSMTP)
    monkeypatch.setattr(settings, "EMAIL_BACKEND", "smtp")
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.test")
    assert EmailService().send_instructor_approval("a@example.com", "Ada")
    assert [p.get_content_type() for p in sent["msg"].iter_parts()] == ["text/plain", "text/html"]
