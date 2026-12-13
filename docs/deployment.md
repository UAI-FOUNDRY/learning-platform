# Deployment and production configuration

This guide lists what has to be configured before the platform runs in production. Every
setting is read by the backend from environment variables (or `backend/.env`) and is defined in
`backend/app/config/settings.py`.

Never commit a real `.env` file. The `.env.example` files contain placeholders only.

## 1. Backend settings

| Setting | Production value |
|---|---|
| `ENVIRONMENT` | `production`. The server then refuses unsafe settings at startup. |
| `SECRET_KEY` | A new random value, at least 32 characters: `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Changing it signs every user out. |
| `DATABASE_URL` | Supabase **session pooler** URL (port 5432): `postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres` |
| `DB_POOL_SIZE`, `DB_MAX_OVERFLOW` | Keep `DB_POOL_SIZE + DB_MAX_OVERFLOW` (per backend process) × number of processes below the pooler's client limit (15 on the free plan). For one process, `5` and `5` is safe. |
| `CORS_ORIGINS` | The frontend's real origin, for example `https://learn.example.com`. Never `*`. |
| `FRONTEND_URL` | Same origin. Used for links in emails. |
| `API_PUBLIC_URL` | The backend's public URL. |

Run the database migrations before starting the new version (see `database/README.md`).

## 2. Email (SMTP)

Status: **not configured.** The backend currently uses `EMAIL_BACKEND=console`, which prints
emails (verification, password reset, announcements) to the server log instead of sending them.

To send real email, set:

```
EMAIL_BACKEND=smtp
EMAIL_FROM=LearnSpace <no-reply@your-domain>
SMTP_HOST=smtp.your-provider.com
SMTP_PORT=587
SMTP_USER=...
SMTP_PASSWORD=...
SMTP_USE_TLS=true        # port 587; for port 465 use SMTP_USE_SSL=true and SMTP_USE_TLS=false
```

Any SMTP provider works (Gmail with an app password, SendGrid, Mailgun, Amazon SES, Brevo).
After configuring it, test it by requesting a password reset for a real mailbox.

## 3. File storage (Supabase Storage)

Status: **not configured.** The backend uses `STORAGE_BACKEND=local`, which saves uploads in
`UPLOAD_DIR` on the server's disk. That is lost on most hosting platforms when the server restarts.

To use Supabase Storage:

1. In the Supabase dashboard, create two buckets:
   - `public-assets`, **public** (course thumbnails, avatars)
   - `course-files`, **private** (videos, lecture resources, assignment submissions)
2. Set:

```
STORAGE_BACKEND=supabase
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...        # server only; never put it in the frontend
STORAGE_PUBLIC_BUCKET=public-assets
STORAGE_PRIVATE_BUCKET=course-files
```

3. Test it by uploading a course thumbnail and a lecture video, then opening both as a learner.

Files already uploaded to local storage are not moved automatically.

## 4. Code runner (coding exercises)

Status: **disabled** (`CODE_RUNNER=disabled`). Instructors can write exercises and learners can
read them and save code, but Run and Submit return 503 and the page explains why.

To enable it, connect a [Judge0](https://judge0.com) server, self-hosted or hosted:

```
CODE_RUNNER=judge0
JUDGE0_URL=https://your-judge0-server
JUDGE0_AUTH_TOKEN=...                 # if your server requires one
JUDGE0_AUTH_HEADER=X-Auth-Token       # or X-RapidAPI-Key for RapidAPI
```

Do not use `CODE_RUNNER=local` in production: it runs student code on the API server itself.

## 5. AI tutor

Status: **disabled** (`AI_PROVIDER=disabled`). The AI tutor page shows a notice instead of the chat.

To enable it:

```
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=...
AI_MODEL=claude-haiku-5-5
```

Then make sure the tutor is switched on in **Admin → Settings**, and set the daily message limit there.

## 6. Frontend

Set `VITE_API_BASE_URL` to the backend's public URL plus `/api/v1` when building:

```
cd frontend
VITE_API_BASE_URL=https://api.your-domain/api/v1 npm run build
```

Serve `frontend/dist` as a static site with a fallback to `index.html`, so routes such as
`/learner/dashboard` load directly.

## 7. Credentials that must be rotated

Commit `fba1a0c` (11 December 2026) added real credentials to `frontend/.env.example`. Commit
`12482ce` removed them from the file, but they are still in the Git history, which anyone with
access to the repository can read. Treat them as public and replace them:

| Credential | Still in use? | What to do |
|---|---|---|
| Supabase database password | Yes | Supabase → Project Settings → Database → Reset database password, then update `DATABASE_URL` everywhere it is used. |
| Supabase `service_role` key | Yes | Supabase → Project Settings → API → generate new keys, then update `SUPABASE_SERVICE_ROLE_KEY`. |
| `SECRET_KEY` | No (the backend uses a different one) | Still generate a new one before production. |
| SMTP password | Not configured now | If that password belongs to a real mailbox, change it with the provider. |

Rewriting Git history does not remove these values from clones or forks, and it would disrupt
the team. Rotating the credentials is the fix.

## 8. Before going live

- [ ] `ENVIRONMENT=production` and the backend starts without configuration errors
- [ ] New `SECRET_KEY`, database password and `service_role` key
- [ ] `CORS_ORIGINS` and `FRONTEND_URL` set to the real domain
- [ ] SMTP tested with a real password reset
- [ ] Supabase Storage tested with an upload and download
- [ ] Code runner and AI tutor either configured and tested, or left disabled on purpose
- [ ] Database migrations applied
- [ ] Only one backend process per pooler connection budget (see `DB_POOL_SIZE`)
