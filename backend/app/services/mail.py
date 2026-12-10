import smtplib

from email.message import EmailMessage
from flask import current_app


def send_recovery_email(recipient, subject, body):
    if (
        not current_app.debug
        or current_app.config.get("RECOVERY_MAIL_MODE") != "local"
    ):
        raise RuntimeError("Development email delivery is disabled.")

    message = EmailMessage()

    message["From"] = "no-reply@codecommons.test"
    message["To"] = recipient
    message["Subject"] = subject

    message.set_content(body)

    with smtplib.SMTP(
        "127.0.0.1",
        8025,
        timeout=5
    ) as smtp:
        smtp.send_message(message)
