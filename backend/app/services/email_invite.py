from email.message import EmailMessage
import logging
import smtplib

from app.core.config import settings

logger = logging.getLogger("fairshare.email")


def send_invite_email(*, to_email: str, group_name: str, invite_url: str, inviter_name: str, note: str | None) -> tuple[bool, str]:
    subject = f"{inviter_name} invited you to “{group_name}” on Fairshare"
    body_lines = [
        "Hi,",
        "",
        f"{inviter_name} invited you to split expenses in “{group_name}” on Fairshare.",
        "",
        "Open this link to join (sign in or register first):",
        invite_url,
        "",
    ]
    if note:
        body_lines.extend(["Message:", note, ""])
    body_lines.append("— Fairshare")
    body = "\n".join(body_lines)

    if not settings.SMTP_HOST:
        logger.info("SMTP not configured — invite email to %s: %s", to_email, invite_url)
        return False, "SMTP not configured; copy the invite link below."

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM or settings.SMTP_USER or "fairshare@localhost"
    msg["To"] = to_email
    msg.set_content(body)

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as smtp:
            smtp.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            smtp.send_message(msg)
        return True, f"Invite sent to {to_email}"
    except Exception as exc:
        logger.exception("Failed to send invite email")
        return False, f"Could not send email ({exc}). Use the invite link instead."
