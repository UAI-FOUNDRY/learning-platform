# Admin-Approved Instructor Access

People who want to teach submit an **instructor access request**. A Super Admin approves or rejects it.
No user account of any kind exists until approval, and no token is ever issued for a request.

```
submit ──► pending ──► approved  → a User (role=instructor) is created with the applicant's original password hash
                  └──► rejected  → no User is created; the reason is emailed and shown on sign-in
```

**Status: Stage 1 (structure, UI, API contracts, emails) is complete. Stage 2 (database) is not started.**
Until Stage 2, every endpoint that needs stored requests answers `503` with
`{"detail": {"code": "instructor_requests_unavailable", "message": "..."}}`. Nothing is stored in memory
or anywhere else, and nothing pretends to have been saved.

---

## 1. What exists after Stage 1

| Area | Status | Where |
|---|---|---|
| Request/response schemas and validation | Done | `backend/app/schemas/instructor_request.py` |
| Business rules (duplicates, state changes, transaction boundaries, post-commit side effects) | Done, written against a storage interface | `backend/app/services/instructor_request_service.py` |
| Storage | **Interface only.** `NotConnectedRepository` returns 503 for every call | same file |
| Public + Super Admin API routes and OpenAPI docs | Done | `backend/app/api/instructor_requests.py` (registered in `app/main.py`) |
| Login explanation for pending/rejected applicants | Done; inactive until storage exists | `backend/app/api/auth.py` → `_login` |
| Email templates (HTML + plain text) | Done | `backend/app/services/email_templates.py` |
| Email delivery functions | Done | `backend/app/services/email_service.py` |
| Super Admin in-app notification | Done (new type `instructor_request`) | `notify_super_admin_new_instructor_request` in the service |
| Registration UI (instructor fields, notice, "Request Instructor Access") | Done | `frontend/src/pages/auth/Register.jsx` |
| Login UI for pending/rejected | Done | `frontend/src/pages/auth/Login.jsx` |
| Super Admin "Instructor requests" page + sidebar badge | Done; shows a "not connected yet" state | `frontend/src/pages/admin/InstructorRequests.jsx`, `layouts/AdminLayout.jsx` |
| Tests | Done | `backend/tests/test_instructor_requests.py` |

The tests include a workflow suite that runs the real service and API against a **test-only** repository
double, so approve, reject, emails, login messages and the 404/409 cases are already verified. The Stage 2
repository must pass the same suite.

---

## 2. API

Paths follow the existing `/api/v1` convention. Error bodies use the project's normal shape
(`{"detail": ..., "message": "...", "error_type": "..."}`).

### Public: `/api/v1/instructor-requests`

| Method & path | Body | Success | Errors |
|---|---|---|---|
| `POST /` | `full_name`, `email`, `password`, `confirm_password`, `qualification`, `teaching_experience` (20–3000 chars), `portfolio_url` (optional, http/https) | `201 {request_id, status: "pending", message}`: **no token, no user** | `403` sign-up disabled by setting · `409` email has an account / a pending request / may not reapply · `422` invalid input · `503` not connected |
| `POST /status` | `email`, `password` | `200 {status, submitted_at, reviewed_at, rejection_reason, can_reapply}` | `404` no match (unknown email and wrong password look the same) · `429` lockout · `503` |

### Login: `POST /api/v1/auth/login` (existing endpoint, unchanged contract)

Only when **no user** matches the email, and only if the password matches the latest request's hash:

- pending → `403 {"detail": {"code": "instructor_request_pending", "message", "submitted_at"}}`
- rejected → `403 {"detail": {"code": "instructor_request_rejected", "message", "rejection_reason", "can_reapply"}}`

Every other case keeps the generic `401 "Incorrect email or password"`, so request status cannot be probed
without the password. An approved request has a real user, so normal login applies. If the lookup fails for
any reason, login behaves exactly as before.

### Super Admin: `/api/v1/admin/instructor-requests` (all need `super_admin`; others get `401`/`403`)

| Method & path | Notes |
|---|---|
| `GET /?status=pending\|approved\|rejected&q=&page=1&limit=20` | `{items, total, page, limit, total_pages}`. `q` searches name and email. Pending lists oldest first. |
| `GET /counts` | `{pending, approved, rejected}`. Drives the sidebar badge. |
| `GET /{id}` | Full details. Never includes the password or hash. `404` if unknown. |
| `POST /{id}/approve` | Creates the instructor account. `404` unknown · `409` not pending, or email already has an account. Returns `{request, email_sent, message}`. |
| `POST /{id}/reject` | Body `{reason (required, ≥10 chars), can_reapply (default true)}`. `404` · `409` · `422`. |
| `GET /email-previews/{received\|approved\|rejected}?format=html\|text` | Renders a template with sample data. Sends nothing. |
| `POST /email-previews/{name}/send` | Sends a sample **only to the signed-in admin's own address**, through the configured backend. |

---

## 3. Emails

Generation (`email_templates.py`) is separate from delivery (`email_service.py`). Every email has an HTML
part (inline-styled, responsive, LearnSpace branding, all user text escaped) and a plain-text part, sent as
`multipart/alternative`.

| Event | Function | Subject |
|---|---|---|
| Request saved | `email_service.send_instructor_request_received` | Instructor Access Request Received — LearnSpace |
| Approval committed | `email_service.send_instructor_approval` | Your Instructor Access Has Been Approved — LearnSpace (login link uses `FRONTEND_URL`) |
| Rejection committed | `email_service.send_instructor_rejection` | Update on Your Instructor Access Request — LearnSpace (includes the reason and whether they can reapply) |
| Request saved | `instructor_request_service.notify_super_admin_new_instructor_request` | In-app notification to every active Super Admin: name, email, time, link to `/admin/instructor-requests?status=pending` |

**Configuration** uses the existing settings, so no new variables are needed:

- `EMAIL_BACKEND=console` (default): emails are written to the server log. Nothing is sent. Use this in development.
- `EMAIL_BACKEND=memory`: emails are kept in `email_service.outbox`. The test suite uses this.
- `EMAIL_BACKEND=smtp` plus `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_USE_TLS` / `SMTP_USE_SSL`, `EMAIL_FROM`: real delivery.
- `FRONTEND_URL` is used for the login and reapply links.

To check real delivery safely, sign in as a Super Admin and call
`POST /api/v1/admin/instructor-requests/email-previews/approved/send`. It goes only to your own address.

Sending never raises. The service calls the email functions only **after** `db.commit()`, so a mail failure
cannot roll back an approval or rejection. The API reports `email_sent: false` and the admin page shows a
warning toast.

---

## 4. Stage 2: database work required

### 4.1 Table `instructor_requests`

| Column | Type | Notes |
|---|---|---|
| `id` | `varchar(64)` PK | Same id style as `users.id` |
| `full_name` | `varchar(120)` not null | |
| `email` | `varchar(255)` not null | Stored lower-case |
| `password_hash` | `varchar(255)` not null | Copied into `users.hashed_password` on approval. Never returned by the API. |
| `qualification` | `varchar(200)` not null | |
| `teaching_experience` | `text` not null | |
| `portfolio_url` | `varchar(2048)` null | |
| `status` | `varchar(16)` not null, default `'pending'` | `CHECK (status IN ('pending','approved','rejected'))` |
| `submitted_at` | `timestamptz` not null, default `now()` | |
| `reviewed_at` | `timestamptz` null | |
| `reviewed_by_id` | `varchar(64)` null → `users.id` `ON DELETE SET NULL` | |
| `rejection_reason` | `text` null | `CHECK (status <> 'rejected' OR length(trim(rejection_reason)) >= 10)` |
| `can_reapply` | `boolean` not null, default `true` | |
| `approved_user_id` | `varchar(64)` null → `users.id` `ON DELETE SET NULL` | |
| `created_at`, `updated_at` | `timestamptz` | Follow the existing table conventions |

Indexes:

- **Partial unique** `UNIQUE (email) WHERE status = 'pending'`: at most one open request per email. This is what makes the duplicate check race-safe.
- `(status, submitted_at)` for the tabs and queue order.
- `email` (or a trigram/lower index) for search.

Follow the project's existing RLS/security conventions from migration `0004` if this table is exposed through Supabase.

### 4.2 Code

1. Add the SQLAlchemy model and an Alembic migration (`0006_...`).
2. Implement `InstructorRequestRepository` (see the Protocol in the service). Rules:
   - Never commit; the service owns the transaction.
   - `get_for_update` must use `SELECT ... FOR UPDATE` so two admins cannot decide the same request at once.
   - `search` sorts pending oldest-first and the other statuses newest-first, and matches `q` case-insensitively against name and email.
3. Wire it in: `instructor_request_service.use_repository(SqlInstructorRequestRepository())`, or make it the constructor default.
4. Run `tests/test_instructor_requests.py` against the real repository, and replace or extend the Part 1 "503" tests.
5. Map a unique-index violation on submit (two simultaneous submissions) to `409`.

### 4.3 Decisions to settle in Stage 2

- **Close the old instructor sign-up path.** `POST /auth/register` with `role: "instructor"` still creates an instructor account directly. The web app no longer uses it, but the endpoint was left unchanged in Stage 1 because existing tests depend on it and the instructions said not to remove endpoints. Once Stage 2 is live, it should reject `role=instructor` (or redirect it to this flow). Until then, a Super Admin can block it by setting `users.allow_instructor_self_signup = false`. Note that this setting also blocks the new request form.
- **Email verification for approved instructors.** Approved users are created with `is_email_verified = false`. If `users.require_email_verification` is on, they must verify before signing in. Choose one: send a verification link with the approval email, verify the address at submission time, or mark the address verified on approval.
- **Retention.** Decide how long rejected requests (and their password hashes) are kept.
