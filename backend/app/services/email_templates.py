"""Email content generation (no delivery here).

Every template returns a `RenderedEmail` (subject, plain text, HTML). `email_service` only
delivers what these functions produce, so the wording can be previewed and tested without
sending anything.

The HTML uses a single centred table with inline styles: that is what renders reliably in
Gmail, Outlook and phone mail apps. Everything user-supplied is HTML-escaped.
"""
from dataclasses import dataclass
from datetime import datetime
from html import escape
from typing import Optional

from app.config.settings import settings

BRAND_NAME = "LearnSpace"
BRAND_COLOR = "#722F37"      # burgundy, same as the web app
BRAND_TEXT = "#3E2723"
MUTED_TEXT = "#6D5A55"
PAGE_BG = "#F6F1EC"


@dataclass(frozen=True)
class RenderedEmail:
    subject: str
    text: str
    html: str


def frontend_link(path: str) -> str:
    return f"{settings.FRONTEND_URL.rstrip('/')}/{path.lstrip('/')}"


def _layout(*, preheader: str, heading: str, body_html: str,
            button_label: Optional[str] = None, button_url: Optional[str] = None) -> str:
    button = ""
    if button_label and button_url:
        button = (
            '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px">'
            f'<tr><td style="border-radius:8px;background:{BRAND_COLOR}">'
            f'<a href="{escape(button_url, quote=True)}" '
            'style="display:inline-block;padding:12px 24px;font-size:15px;font-weight:600;'
            'color:#ffffff;text-decoration:none;border-radius:8px">'
            f"{escape(button_label)}</a></td></tr></table>"
        )
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(heading)}</title>
</head>
<body style="margin:0;padding:0;background:{PAGE_BG};">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">{escape(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{PAGE_BG};padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
       style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;
              font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:{BRAND_TEXT}">
<tr><td style="background:{BRAND_COLOR};padding:20px 28px">
<span style="font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;color:#ffffff">{BRAND_NAME}</span>
</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6">
<h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;color:{BRAND_TEXT}">{escape(heading)}</h1>
{body_html}
{button}
</td></tr>
<tr><td style="padding:16px 28px 24px;border-top:1px solid #EDE3DB;font-size:12px;line-height:1.5;color:{MUTED_TEXT}">
You are receiving this email because an instructor access request was submitted on {BRAND_NAME} with this address.
If that wasn't you, you can ignore this message.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>"""


def _p(text: str) -> str:
    return f'<p style="margin:0 0 14px">{text}</p>'


def _text_footer() -> str:
    return (
        f"\n\n— The {BRAND_NAME} team\n\n"
        f"You are receiving this email because an instructor access request was submitted on {BRAND_NAME} "
        "with this address. If that wasn't you, you can ignore this message."
    )


# ---------------------------------------------------------------- applicant emails
def instructor_request_received(full_name: str) -> RenderedEmail:
    subject = f"Instructor Access Request Received — {BRAND_NAME}"
    name = full_name.strip() or "there"
    text = (
        f"Hi {name},\n\n"
        f"Thank you for applying to teach on {BRAND_NAME}. We have received your instructor access request.\n\n"
        "A Super Admin will review your qualifications and teaching experience. You will receive another "
        "email as soon as a decision has been made.\n\n"
        "Until then you cannot sign in as an instructor, and no account has been created yet. "
        "If your request is approved, you will sign in with the email and password you used to apply."
        + _text_footer()
    )
    html = _layout(
        preheader="We have your request. A Super Admin will review it shortly.",
        heading="We've received your request",
        body_html=(
            _p(f"Hi {escape(name)},")
            + _p(f"Thank you for applying to teach on {BRAND_NAME}. We have received your instructor access request.")
            + _p("A Super Admin will review your qualifications and teaching experience. "
                 "You will receive another email as soon as a decision has been made.")
            + _p("Until then you cannot sign in as an instructor, and no account has been created yet. "
                 "If your request is approved, you will sign in with the email and password you used to apply.")
            + _p(f"— The {BRAND_NAME} team")
        ),
    )
    return RenderedEmail(subject, text, html)


def instructor_request_approved(full_name: str) -> RenderedEmail:
    subject = f"Your Instructor Access Has Been Approved — {BRAND_NAME}"
    name = full_name.strip() or "there"
    login_url = frontend_link("/login")
    text = (
        f"Hi {name},\n\n"
        f"Congratulations! Your request for instructor access on {BRAND_NAME} has been approved.\n\n"
        "You can now sign in with the email address and password you used when you applied:\n"
        f"{login_url}\n\n"
        "Once signed in, the instructor tools are available to you: create courses, build your curriculum "
        "and submit courses for publication."
        + _text_footer()
    )
    html = _layout(
        preheader="You can now sign in and start creating courses.",
        heading="Your instructor access is approved",
        body_html=(
            _p(f"Hi {escape(name)},")
            + _p(f"Congratulations! Your request for instructor access on {BRAND_NAME} has been approved.")
            + _p("You can now sign in with the <strong>email address and password you used when you applied</strong>.")
            + _p("Once signed in, the instructor tools are available to you: create courses, "
                 "build your curriculum and submit courses for publication.")
        ),
        button_label="Sign in to LearnSpace",
        button_url=login_url,
    )
    return RenderedEmail(subject, text, html)


def instructor_request_rejected(full_name: str, reason: str, can_reapply: bool = True) -> RenderedEmail:
    subject = f"Update on Your Instructor Access Request — {BRAND_NAME}"
    name = full_name.strip() or "there"
    reason = reason.strip()
    register_url = frontend_link("/register?role=instructor")
    reapply_sentence = (
        "You are welcome to submit a new request once you have addressed the points above."
        if can_reapply else
        "If you have questions about this decision, please reply to this email."
    )
    reapply_text = f"{reapply_sentence} You can apply again here: {register_url}" if can_reapply else reapply_sentence
    text = (
        f"Hi {name},\n\n"
        f"Thank you for your interest in teaching on {BRAND_NAME}. After careful review, we are unable to "
        "approve your instructor access request at this time.\n\n"
        f"Reason given by the reviewer:\n{reason}\n\n"
        f"{reapply_text}\n\n"
        "We appreciate the time you took to apply."
        + _text_footer()
    )
    html = _layout(
        preheader="An update on your instructor access request.",
        heading="An update on your request",
        body_html=(
            _p(f"Hi {escape(name)},")
            + _p(f"Thank you for your interest in teaching on {BRAND_NAME}. After careful review, "
                 "we are unable to approve your instructor access request at this time.")
            + '<p style="margin:0 0 6px;font-weight:600">Reason given by the reviewer</p>'
            + f'<blockquote style="margin:0 0 16px;padding:12px 16px;background:{PAGE_BG};'
              f'border-left:4px solid {BRAND_COLOR};border-radius:4px;white-space:pre-line">{escape(reason)}</blockquote>'
            + _p(escape(reapply_sentence))
            + _p("We appreciate the time you took to apply.")
        ),
        button_label="Submit a new request" if can_reapply else None,
        button_url=register_url if can_reapply else None,
    )
    return RenderedEmail(subject, text, html)


# ---------------------------------------------------------------- super admin notification
def super_admin_new_request_notification(full_name: str, email: str, submitted_at: datetime) -> dict:
    """Content for the in-app notification each Super Admin receives (title, message, link)."""
    when = submitted_at.strftime("%d %b %Y, %H:%M UTC")
    return {
        "title": f"New instructor request: {full_name}"[:255],
        "message": f"{full_name} ({email}) requested instructor access on {when}.",
        "link_url": "/admin/instructor-requests?status=pending",
    }
