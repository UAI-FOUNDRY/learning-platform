"""Sending transactional email (password reset, email verification).

EMAIL_BACKEND=console  -> the email is written to the server log (default for development;
                          copy the link from there)
EMAIL_BACKEND=smtp     -> real delivery through SMTP_HOST / SMTP_USER / SMTP_PASSWORD
EMAIL_BACKEND=memory   -> kept in `email_service.outbox` (automated tests)

Sending never raises: a mail outage must not break registration or password reset.
"""
import logging
import smtplib
import ssl
from email.message import EmailMessage
from typing import List, Optional

from app.config.settings import settings
from app.services import email_templates
from app.services.email_templates import RenderedEmail

logger = logging.getLogger(__name__)


class EmailService:
    def __init__(self) -> None:
        self.outbox: List[dict] = []

    def send(self, to: str, subject: str, body: str, html: Optional[str] = None) -> bool:
        """Deliver one email. `body` is the plain-text part; `html`, if given, is sent as the
        multipart/alternative HTML version (clients that cannot show HTML fall back to `body`)."""
        backend = (settings.EMAIL_BACKEND or "console").lower()
        try:
            if backend == "memory":
                self.outbox.append({"to": to, "subject": subject, "body": body, "html": html})
                return True
            if backend == "smtp" and not settings.SMTP_HOST:
                # Don't pretend it worked: nothing would reach the user's inbox.
                logger.error("EMAIL_BACKEND=smtp but SMTP_HOST is empty; email to %s (%s) was NOT sent", to, subject)
                return False
            if backend == "smtp":
                msg = EmailMessage()
                msg["From"], msg["To"], msg["Subject"] = settings.EMAIL_FROM, to, subject
                msg.set_content(body)
                if html:
                    msg.add_alternative(html, subtype="html")
                timeout = settings.SMTP_TIMEOUT_SECONDS
                if settings.SMTP_USE_SSL:
                    client = smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=timeout,
                                              context=ssl.create_default_context())
                else:
                    client = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=timeout)
                with client as smtp:
                    if not settings.SMTP_USE_SSL and settings.SMTP_USE_TLS:
                        smtp.starttls(context=ssl.create_default_context())
                    if settings.SMTP_USER:
                        smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
                    smtp.send_message(msg)
                return True
            logger.warning(
                "EMAIL NOT SENT (EMAIL_BACKEND=console, development only). Set EMAIL_BACKEND=smtp to deliver it.\n"
                "to=%s subject=%s\n%s%s", to, subject, body,
                f"\n[+ HTML version, {len(html)} chars]" if html else "",
            )
            return True
        except Exception:  # pragma: no cover - network failures
            logger.exception("Could not send email to %s", to)
            return False

    def describe(self) -> dict:
        """Safe-to-show summary of the email setup (never includes the password)."""
        backend = (settings.EMAIL_BACKEND or "console").lower()
        return {
            "backend": backend,
            "delivers_real_email": backend == "smtp" and bool(settings.SMTP_HOST),
            "from": settings.EMAIL_FROM,
            "smtp_host": settings.SMTP_HOST or None,
            "smtp_port": settings.SMTP_PORT if settings.SMTP_HOST else None,
            "smtp_security": "ssl" if settings.SMTP_USE_SSL else ("starttls" if settings.SMTP_USE_TLS else "none"),
            "smtp_user_set": bool(settings.SMTP_USER),
        }

    # ---- templates -------------------------------------------------------------
    def send_password_reset(self, to: str, name: str, token: str) -> bool:
        link = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={token}"
        return self.send(
            to,
            "Reset your password",
            f"Hi {name},\n\nUse this link to choose a new password (valid for "
            f"{settings.PASSWORD_RESET_EXPIRE_MINUTES} minutes):\n{link}\n\n"
            "If you did not ask for this, you can ignore this email.",
        )

    def send_verification(self, to: str, name: str, token: str) -> bool:
        link = f"{settings.FRONTEND_URL.rstrip('/')}/verify-email?token={token}"
        return self.send(
            to,
            "Verify your email address",
            f"Hi {name},\n\nConfirm your email address with this link:\n{link}\n\n"
            "If you did not create an account, you can ignore this email.",
        )

    # ---- instructor access requests -------------------------------------------
    # Content lives in email_templates; these only deliver it. Like every send here they
    # never raise, so callers can use them after a commit without risking the commit.
    def send_rendered(self, to: str, email: RenderedEmail) -> bool:
        return self.send(to, email.subject, email.text, email.html)

    def send_instructor_request_received(self, to: str, full_name: str) -> bool:
        return self.send_rendered(to, email_templates.instructor_request_received(full_name))

    def send_instructor_approval(self, to: str, full_name: str) -> bool:
        return self.send_rendered(to, email_templates.instructor_request_approved(full_name))

    def send_instructor_rejection(self, to: str, full_name: str, reason: str, can_reapply: bool = True) -> bool:
        return self.send_rendered(to, email_templates.instructor_request_rejected(full_name, reason, can_reapply))


email_service = EmailService()
