# Admin-Approved Instructor Access

People who want to teach submit an **instructor access request**. A Super Admin approves or rejects it.
No user account of any kind exists until approval, and no token is ever issued for a request.

```
submit ──► pending ──► approved  → a users row (role=instructor) is created, reusing the request's password hash
                  └──► rejected  → no user is created; the reason is emailed and shown on sign-in; may reapply
```

`POST /auth/register` refuses `role: "instructor"` (403, `code: instructor_requires_approval`).
Instructor accounts are created only by approving a request.

## 1. Where things live

| Part | File |
|---|---|
| Table model | `backend/app/models/instructor_access_request.py` |
| Migration | `backend/alembic/versions/0006_instructor_access_requests.py` |
| Schemas | `backend/app/schemas/instructor_request.py` |
| Rules + storage | `backend/app/services/instructor_request_service.py` |
| Routes | `backend/app/api/instructor_requests.py` |
| Login hook | `backend/app/api/auth.py` → `_login` |
| Email templates / delivery | `backend/app/services/email_templates.py`, `email_service.py` |
| Sign-up / login UI | `frontend/src/pages/auth/Register.jsx`, `Login.jsx` |
| Super Admin page + sidebar badge | `frontend/src/pages/admin/InstructorRequests.jsx`, `layouts/AdminLayout.jsx` |
| Tests | `backend/tests/test_instructor_requests.py` |

## 2. Table `instructor_access_requests` (migration 0006)

| Column | Type | Notes |
|---|---|---|
| `id` | `varchar(64)` PK | UUID string, same as `users.id` |
| `full_name` | `varchar(255)` | |
| `email` | `varchar(255)` | Stored lower-case; compared with `lower()` |
| `password_hash` | `varchar(255)` | bcrypt hash from the existing utility. Never returned by the API. |
| `qualification` | `varchar(200)` | |
| `teaching_experience` | `text` | |
| `portfolio_url` | `varchar(2048)` null | |
| `status` | `varchar(16)` default `pending` | CHECK `pending / approved / rejected` |
| `requested_at` | `timestamptz` default `now()` | |
| `reviewed_by_id` | FK → `users.id` ON DELETE SET NULL | |
| `reviewed_at` | `timestamptz` null | CHECK: required once not pending |
| `rejection_reason` | `text` null | CHECK: required (non-blank) when rejected |
| `can_reapply` | `boolean` default `true` | |
| `approved_user_id` | FK → `users.id` ON DELETE SET NULL | The account created on approval |
| `request_ip` | `varchar(45)` null | Used only for the submission rate limit |
| `created_at`, `updated_at` | `timestamptz` | |

Indexes:

- `uq_instructor_access_requests_pending_email`: **unique** on `lower(email)` where `status = 'pending'`. At most one open request per email. This also makes simultaneous submissions safe: the loser gets 409.
- `lower(email)`, `(status, requested_at)`, `(request_ip, requested_at)`, `reviewed_by_id`, `approved_user_id`.

Row Level Security is enabled with no policies, and Supabase's `anon` / `authenticated` roles are revoked, the same as every other table (see 0004). The backend connects as the table owner and is unaffected.

The migration is additive. It creates only this table and changes no existing table or row. Downgrade drops only this table.

## 3. API

### Public: `/api/v1/instructor-requests`

| Method & path | Success | Errors |
|---|---|---|
| `POST /` body: `full_name, email, password, confirm_password, qualification, teaching_experience (20–3000), portfolio_url?` | `201 {request_id, status:"pending", message}`: **no token, no user** | `403` applications switched off · `409` account exists / pending request exists / reapply not allowed · `422` invalid · `429` rate limit |
| `POST /status` body: `email, password` | `200 {status, submitted_at, reviewed_at, rejection_reason, can_reapply}` | `404` (unknown email and wrong password look the same) · `429` |

Success message: *"Request received. A Super Admin will review it, and you will be emailed at this address once a decision is made."*

**Rate limit:** at most `users.instructor_requests_per_hour` submissions per IP address per hour (default 5; `0` turns it off). It is counted in the database, so it works across several server processes. To change it, add or edit that platform setting.

### Login: `POST /api/v1/auth/login` (contract unchanged)

Only when no user has that email **and** the password matches the latest request:

- pending → `403 {detail: {code: "instructor_request_pending", message}}`
- rejected → `403 {detail: {code: "instructor_request_rejected", message, rejection_reason, can_reapply}}`

Everything else returns the generic `401 "Incorrect email or password"`. No token is issued in either case.

### Super Admin: `/api/v1/admin/instructor-requests`

Every endpoint returns `401` when you are not signed in and `403` when you are not a Super Admin (checked on the backend).

| Method & path | Notes |
|---|---|
| `GET /?status=&q=&sort=newest\|oldest&page=&limit=` | `q` matches name or email (case-insensitive). Default order: pending oldest first, others newest first. |
| `GET /counts` | `{pending, approved, rejected}` |
| `GET /{id}` | Full details. No password data. `404` if unknown. |
| `POST /{id}/approve` | Row-locked transaction: create the instructor user (same hash), mark approved, record reviewer, time and user id, write the audit entry. One commit. `409` if not pending or the email already has an account (the request then stays pending). |
| `POST /{id}/reject` | Body `{reason (≥10 chars), can_reapply=true}`. `409` if not pending. |
| `GET /email-previews/{received\|approved\|rejected}` · `POST …/send` | Render a template, or send a sample to your own address only. |

Approve and reject return `{request, email_sent, email_status, message}`. `email_status` is `sent` (delivered over SMTP), `logged` (development backend, not delivered) or `failed`.

## 4. Emails and notifications

| After this commits | Sent |
|---|---|
| Submission | "Instructor Access Request Received — LearnSpace" to the applicant, plus an in-app notification to every active Super Admin (name, email, time, link to the pending tab) |
| Approval | "Your Instructor Access Has Been Approved — LearnSpace" with a sign-in link built from `FRONTEND_URL` |
| Rejection | "Update on Your Instructor Access Request — LearnSpace" with the reason and reapply instructions |

Emails are sent only after the commit, and sending never raises. A mail failure is logged and reported as `email_status: "failed"`; it never undoes the decision. Repeating an approve or reject returns 409 before any email is sent, so no duplicate emails go out. Delivery is a single attempt; there is no retry queue.

Configuration uses the existing variables in `backend/.env`:

- `EMAIL_BACKEND=console`: development. Emails are written to the server log, not delivered.
- `EMAIL_BACKEND=smtp` with `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_USE_TLS`/`SMTP_USE_SSL` and `EMAIL_FROM`: real delivery.
- `FRONTEND_URL` is used for the links in the emails.

## 5. Audit log

Three actions are recorded in `audit_logs`, each with the request id, the time and (for decisions) the Super Admin:

- `instructor_request.submitted`
- `instructor_request.approved` (with the new user id)
- `instructor_request.rejected` (with the reason)

No password data is ever logged.

## 6. Notes

- Approved users are created with `is_email_verified = false`. This only matters if the `users.require_email_verification` setting is switched on (it is off by default). If it is on, they verify through the existing resend-verification flow.
- Rejected requests, including their password hashes, are kept indefinitely. Decide on a retention period if that matters for you.
