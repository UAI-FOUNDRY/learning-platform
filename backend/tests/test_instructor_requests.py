"""Admin-Approved Instructor Access.

Part 1 checks the real Stage 1 wiring: validation, permissions and honest 503s while no
storage is connected, and that no account is ever created by an application.

Part 2 plugs `RecordingRepository` (a TEST DOUBLE that lives only in this file) into the
service to check the full workflow rules now: emails after commit, login explanations,
approval creating the account with the original password, 404/409 cases. The real
SQLAlchemy repository arrives in Stage 2 and must pass the same tests.
"""
import uuid
from datetime import datetime, timezone

import pytest

from app.models.notification import Notification
from app.models.user import User
from app.schemas.instructor_request import InstructorRequestCounts
from app.services.email_service import email_service
from app.services.instructor_request_service import (
    InstructorRequestRecord,
    NotConnectedRepository,
    instructor_request_service,
)
from tests.factories import PASSWORD, auth, make_user

PUBLIC = "/api/v1/instructor-requests"
ADMIN = "/api/v1/admin/instructor-requests"
LOGIN = "/api/v1/auth/login"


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


# =============================================================== Part 1: Stage 1 wiring
def test_service_ships_without_storage():
    assert isinstance(instructor_request_service.repo, NotConnectedRepository)
    assert instructor_request_service.is_connected is False


def test_submit_is_honestly_unavailable_and_creates_no_account(client, db_session):
    before = db_session.query(User).count()
    body = application()
    res = client.post(PUBLIC, json=body)
    assert res.status_code == 503
    assert res.json()["detail"]["code"] == "instructor_requests_unavailable"
    assert res.json()["message"].startswith("Instructor access requests are not available")
    assert db_session.query(User).count() == before
    assert db_session.query(User).filter_by(email=body["email"]).first() is None
    assert "access_token" not in res.text
    assert email_service.outbox == []  # nothing was saved, so no "received" email


@pytest.mark.parametrize("override", [
    {"confirm_password": "different-one"},
    {"teaching_experience": "too short"},
    {"qualification": "   "},
    {"portfolio_url": "not a url"},
    {"email": "nope"},
    {"password": "short", "confirm_password": "short"},
])
def test_submit_validation_is_422(client, override):
    assert client.post(PUBLIC, json=application(**override)).status_code == 422


def test_portfolio_url_is_optional(client):
    # Passes validation and reaches storage (503), i.e. not a 422.
    assert client.post(PUBLIC, json=application(portfolio_url="")).status_code == 503


def test_submit_with_existing_account_email_is_409(client, db_session):
    user = make_user(db_session)
    assert client.post(PUBLIC, json=application(email=user.email)).status_code == 409


def test_submit_respects_instructor_self_signup_setting(client, db_session):
    from app.models.platform_setting import PlatformSetting
    db_session.add(PlatformSetting(key="users.allow_instructor_self_signup", value=False, category="users"))
    db_session.commit()
    assert client.post(PUBLIC, json=application()).status_code == 403


def test_admin_endpoints_require_super_admin(client, db_session):
    learner, instructor = make_user(db_session), make_user(db_session, role="instructor")
    for path in (ADMIN, f"{ADMIN}/counts", f"{ADMIN}/some-id"):
        assert client.get(path).status_code == 401
        assert client.get(path, headers=auth(learner)).status_code == 403
        assert client.get(path, headers=auth(instructor)).status_code == 403
    assert client.post(f"{ADMIN}/x/approve", headers=auth(instructor)).status_code == 403
    assert client.post(f"{ADMIN}/x/reject", json={"reason": "Not enough detail given"},
                       headers=auth(learner)).status_code == 403


def test_admin_endpoints_are_503_until_storage_exists(client, db_session):
    admin = make_user(db_session, role="super_admin")
    h = auth(admin)
    assert client.get(ADMIN, headers=h).status_code == 503
    assert client.get(f"{ADMIN}/counts", headers=h).status_code == 503
    assert client.get(f"{ADMIN}/abc", headers=h).status_code == 503
    assert client.post(f"{ADMIN}/abc/approve", headers=h).status_code == 503
    assert client.post(f"{ADMIN}/abc/reject", json={"reason": "Missing teaching samples"}, headers=h).status_code == 503


def test_reject_reason_is_mandatory(client, db_session):
    h = auth(make_user(db_session, role="super_admin"))
    assert client.post(f"{ADMIN}/abc/reject", json={}, headers=h).status_code == 422
    assert client.post(f"{ADMIN}/abc/reject", json={"reason": "   short  "}, headers=h).status_code == 422


def test_login_unchanged_without_storage(client, db_session):
    res = client.post(LOGIN, json={"email": "ghost@example.com", "password": "whatever1"})
    assert res.status_code == 401
    assert res.json()["detail"] == "Incorrect email or password"
    user = make_user(db_session)
    assert client.post(LOGIN, json={"email": user.email, "password": PASSWORD}).status_code == 200


def test_learner_registration_unchanged(client):
    res = client.post("/api/v1/auth/register", json={
        "email": f"learner-{uuid.uuid4().hex[:6]}@example.com", "full_name": "Lea Learner",
        "password": "Password123", "role": "learner"})
    assert res.status_code == 201
    assert res.json()["role"] == "learner"


# ---- email templates (complete in Stage 1)
@pytest.mark.parametrize("name,subject", [
    ("received", "Instructor Access Request Received — LearnSpace"),
    ("approved", "Your Instructor Access Has Been Approved — LearnSpace"),
    ("rejected", "Update on Your Instructor Access Request — LearnSpace"),
])
def test_email_preview_and_test_send(client, db_session, name, subject):
    admin = make_user(db_session, role="super_admin")
    h = auth(admin)
    html = client.get(f"{ADMIN}/email-previews/{name}", headers=h)
    assert html.status_code == 200 and "text/html" in html.headers["content-type"]
    assert "LearnSpace" in html.text
    text = client.get(f"{ADMIN}/email-previews/{name}?format=text", headers=h)
    assert text.text.startswith(f"Subject: {subject}")
    sent = client.post(f"{ADMIN}/email-previews/{name}/send", headers=h)
    assert sent.status_code == 200
    assert email_service.outbox[-1]["to"] == admin.email  # only ever the admin themself
    assert email_service.outbox[-1]["html"]


def test_email_preview_unknown_and_forbidden(client, db_session):
    assert client.get(f"{ADMIN}/email-previews/received",
                      headers=auth(make_user(db_session))).status_code == 403
    assert client.get(f"{ADMIN}/email-previews/nope",
                      headers=auth(make_user(db_session, role="super_admin"))).status_code == 404


def test_templates_content_and_escaping(monkeypatch):
    from app.config.settings import settings
    from app.services import email_templates as t
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://learn.example.com/")
    approved = t.instructor_request_approved("Ada")
    assert "https://learn.example.com/login" in approved.text and "https://learn.example.com/login" in approved.html
    assert "password you used" in approved.text
    rejected = t.instructor_request_rejected("<b>Eve</b>", "Needs <script>x</script> samples", can_reapply=True)
    assert "<script>" not in rejected.html and "&lt;script&gt;" in rejected.html
    assert "&lt;b&gt;Eve&lt;/b&gt;" in rejected.html
    assert "Needs <script>x</script> samples" in rejected.text  # plain text is not HTML
    assert "submit a new request" in rejected.text
    final = t.instructor_request_rejected("Eve", "Not a fit for the platform.", can_reapply=False)
    assert "submit a new request" not in final.text
    received = t.instructor_request_received("Ada")
    assert "receive another email" in received.text and "no account has been created" in received.text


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
    msg = sent["msg"]
    assert msg.get_content_type() == "multipart/alternative"
    assert [p.get_content_type() for p in msg.iter_parts()] == ["text/plain", "text/html"]


# =============================================================== Part 2: workflow rules
class RecordingRepository:
    """TEST DOUBLE ONLY. Keeps records in a dict for the duration of one test."""

    def __init__(self):
        self.rows = {}

    def create(self, db, data):
        rec = InstructorRequestRecord(id=uuid.uuid4().hex, status="pending",
                                      submitted_at=datetime.now(timezone.utc), **data.__dict__)
        self.rows[rec.id] = rec
        return rec

    def get(self, db, request_id):
        return self.rows.get(request_id)

    get_for_update = get

    def get_pending_by_email(self, db, email):
        return next((r for r in self.rows.values() if r.email == email and r.status == "pending"), None)

    def get_latest_by_email(self, db, email):
        mine = [r for r in self.rows.values() if r.email == email]
        return max(mine, key=lambda r: r.submitted_at) if mine else None

    def search(self, db, status, query, offset, limit):
        rows = [r for r in self.rows.values() if (not status or r.status == status)
                and (not query or query.lower() in (r.full_name + r.email).lower())]
        return rows[offset:offset + limit], len(rows)

    def counts(self, db):
        c = {s: sum(r.status == s for r in self.rows.values()) for s in ("pending", "approved", "rejected")}
        return InstructorRequestCounts(**c)

    def mark_approved(self, db, record, reviewer, user_id, at):
        record.status, record.reviewed_by_id, record.reviewed_at, record.approved_user_id = \
            "approved", reviewer.id, at, user_id
        return record

    def mark_rejected(self, db, record, reviewer, reason, can_reapply, at):
        record.status, record.reviewed_by_id, record.reviewed_at = "rejected", reviewer.id, at
        record.rejection_reason, record.can_reapply = reason, can_reapply
        return record


@pytest.fixture
def repo():
    double = RecordingRepository()
    original = instructor_request_service.repo
    instructor_request_service.use_repository(double)
    yield double
    instructor_request_service.use_repository(original)


def _submit(client, **overrides):
    body = application(**overrides)
    res = client.post(PUBLIC, json=body)
    assert res.status_code == 201, res.text
    return body, res.json()


def test_submit_flow_sends_email_and_notifies_admins_without_account(client, db_session, repo):
    admin = make_user(db_session, role="super_admin")
    body, out = _submit(client)
    assert out["status"] == "pending" and "access_token" not in out
    assert db_session.query(User).filter_by(email=body["email"]).first() is None
    assert repo.rows[out["request_id"]].password_hash != body["password"]  # hashed
    assert email_service.outbox[-1]["to"] == body["email"]
    assert email_service.outbox[-1]["subject"] == "Instructor Access Request Received — LearnSpace"
    note = db_session.query(Notification).filter_by(user_id=admin.id, type="instructor_request").one()
    assert body["email"] in note.message and note.link_url.startswith("/admin/instructor-requests")
    # duplicate pending request
    assert client.post(PUBLIC, json=application(email=body["email"])).status_code == 409


def test_pending_applicant_login_explains_and_wrong_password_stays_generic(client, repo):
    body, _ = _submit(client)
    res = client.post(LOGIN, json={"email": body["email"], "password": body["password"]})
    assert res.status_code == 403
    assert res.json()["detail"]["code"] == "instructor_request_pending"
    assert "awaiting review" in res.json()["message"]
    wrong = client.post(LOGIN, json={"email": body["email"], "password": "not-the-password"})
    assert wrong.status_code == 401 and wrong.json()["detail"] == "Incorrect email or password"


def test_approve_creates_instructor_with_original_password(client, db_session, repo):
    admin = make_user(db_session, role="super_admin")
    body, out = _submit(client)
    rid = out["request_id"]

    listed = client.get(f"{ADMIN}?status=pending&q=ada", headers=auth(admin)).json()
    assert listed["total"] == 1 and "password" not in str(listed).lower().replace("password_hash", "")
    assert client.get(f"{ADMIN}/counts", headers=auth(admin)).json()["pending"] == 1

    res = client.post(f"{ADMIN}/{rid}/approve", headers=auth(admin))
    assert res.status_code == 200, res.text
    assert res.json()["request"]["status"] == "approved" and res.json()["email_sent"] is True
    user = db_session.query(User).filter_by(email=body["email"]).one()
    assert user.role == "instructor"
    assert email_service.outbox[-1]["subject"] == "Your Instructor Access Has Been Approved — LearnSpace"

    login = client.post(LOGIN, json={"email": body["email"], "password": body["password"]})
    assert login.status_code == 200
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {login.json()['access_token']}"})
    assert me.json()["role"] == "instructor"

    assert client.post(f"{ADMIN}/{rid}/approve", headers=auth(admin)).status_code == 409
    assert client.post(f"{ADMIN}/{rid}/reject", json={"reason": "Changed my mind about it"},
                       headers=auth(admin)).status_code == 409


def test_reject_flow(client, db_session, repo):
    admin = make_user(db_session, role="super_admin")
    body, out = _submit(client)
    reason = "Please include links to course material you have taught."
    res = client.post(f"{ADMIN}/{out['request_id']}/reject", json={"reason": reason}, headers=auth(admin))
    assert res.status_code == 200 and res.json()["request"]["rejection_reason"] == reason
    assert db_session.query(User).filter_by(email=body["email"]).first() is None
    mail = email_service.outbox[-1]
    assert mail["subject"] == "Update on Your Instructor Access Request — LearnSpace" and reason in mail["body"]

    login = client.post(LOGIN, json={"email": body["email"], "password": body["password"]})
    assert login.status_code == 403
    detail = login.json()["detail"]
    assert detail["code"] == "instructor_request_rejected" and detail["rejection_reason"] == reason
    assert detail["can_reapply"] is True

    # status check needs the right password
    assert client.post(f"{PUBLIC}/status", json={"email": body["email"], "password": "nope"}).status_code == 404
    st = client.post(f"{PUBLIC}/status", json={"email": body["email"], "password": body["password"]}).json()
    assert st["status"] == "rejected" and st["can_reapply"] is True
    # may reapply
    assert client.post(PUBLIC, json=application(email=body["email"])).status_code == 201


def test_rejected_without_reapply_is_blocked(client, db_session, repo):
    admin = make_user(db_session, role="super_admin")
    body, out = _submit(client)
    client.post(f"{ADMIN}/{out['request_id']}/reject",
                json={"reason": "Not a fit for this platform.", "can_reapply": False}, headers=auth(admin))
    assert client.post(PUBLIC, json=application(email=body["email"])).status_code == 409


def test_unknown_request_is_404(client, db_session, repo):
    h = auth(make_user(db_session, role="super_admin"))
    assert client.get(f"{ADMIN}/missing", headers=h).status_code == 404
    assert client.post(f"{ADMIN}/missing/approve", headers=h).status_code == 404
    assert client.post(f"{ADMIN}/missing/reject", json={"reason": "Ten characters+"}, headers=h).status_code == 404


def test_email_failure_does_not_undo_approval(client, db_session, repo, monkeypatch):
    admin = make_user(db_session, role="super_admin")
    body, out = _submit(client)

    def boom(*a, **k):
        raise RuntimeError("smtp down")

    monkeypatch.setattr(email_service, "send_instructor_approval", boom)
    res = client.post(f"{ADMIN}/{out['request_id']}/approve", headers=auth(admin))
    assert res.status_code == 200 and res.json()["email_sent"] is False
    assert db_session.query(User).filter_by(email=body["email"]).one().role == "instructor"
