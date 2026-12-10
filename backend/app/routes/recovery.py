import re

from datetime import datetime, timedelta, timezone
from hashlib import sha256
from secrets import token_urlsafe
from threading import Lock
from time import monotonic

from flask import (
    Blueprint,
    current_app,
    jsonify,
    request,
    session,
)

from ..extensions import db
from ..models import User, PasswordResetToken
from ..services.mail import send_recovery_email


recovery_bp = Blueprint("recovery", __name__)

TOKEN_LIFETIME = timedelta(minutes=15)

GENERIC_RESPONSE = (
    "If an account matches that email address, "
    "recovery instructions will be sent."
)


@recovery_bp.record_once
def initialize_rate_limits(state):
    state.app.extensions["recovery_limits"] = {
        "lock": Lock(),
        "entries": {},
    }


def rate_limit(key, maximum, seconds):
    limiter = current_app.extensions["recovery_limits"]
    now = monotonic()

    with limiter["lock"]:
        entries = limiter["entries"]

        for expired in [
            k for k, (_, deadline) in entries.items()
            if deadline <= now
        ]:
            del entries[expired]

        if key not in entries:
            if len(entries) >= 4096:
                return False

            entries[key] = (0, now + seconds)

        count, deadline = entries[key]

        if count >= maximum:
            return False

        entries[key] = (count + 1, deadline)
        return True


def token_digest(token):
    return sha256(token.encode("utf-8")).hexdigest()


@recovery_bp.before_request
def check_recovery_availability():
    if (
        not current_app.debug
        or current_app.config.get("RECOVERY_MAIL_MODE") != "local"
    ):
        return jsonify({
            "error": "Account recovery is currently unavailable."
        }), 503

    address = request.remote_addr or "unknown"

    if not rate_limit(("ip", address), 20, 60):
        return jsonify({
            "error": "Too many requests. Please try again later."
        }), 429


def get_recovery_email():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return None

    email = data.get("email")

    if not isinstance(email, str):
        return None

    email = email.strip().lower()

    if (
        len(email) > 255
        or not email.isprintable()
        or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email)
    ):
        return None

    return email


def deliver_email(recipient, subject, body):
    try:
        send_recovery_email(recipient, subject, body)
    except (OSError, RuntimeError, ValueError):
        current_app.logger.warning(
            "Recovery email delivery failed."
        )


@recovery_bp.post("/forgot-password")
@recovery_bp.post("/forgot-username")
def request_recovery():
    email = get_recovery_email()

    if email is None:
        return jsonify({
            "error": "Enter a valid email address."
        }), 400

    if not rate_limit(("email", token_digest(email)), 3, 900):
        return jsonify({
            "error": "Too many requests. Please try again later."
        }), 429

    user = db.session.scalar(
        db.select(User)
        .where(User.email == email)
        .with_for_update()
    )

    if user is not None:
        if request.path.endswith("/forgot-username"):
            username = user.username

            db.session.commit()

            deliver_email(
                email,
                "Recover your CodeCommons username",
                f"Your CodeCommons username is: {username}"
            )
        else:
            token = token_urlsafe(32)
            digest = token_digest(token)

            now = datetime.now(timezone.utc)

            record = db.session.get(
                PasswordResetToken, user.id
            )

            if record is None:
                record = PasswordResetToken(user_id=user.id)
                db.session.add(record)

            record.token_hash = digest
            record.created_at = now
            record.expires_at = now + TOKEN_LIFETIME

            db.session.commit()

            link = (
                "http://127.0.0.1:5173/reset-password"
                f"#token={token}"
            )

            deliver_email(
                email,
                "Reset your CodeCommons password",
                (
                    "A password reset was requested for your account.\n\n"
                    f"{link}\n\n"
                    "Recovery code:\n"
                    f"{token}\n\n"
                    "This link expires in 15 minutes.\n"
                    "If you did not request this, ignore this message."
                )
            )
    else:
        db.session.rollback()

    return jsonify({
        "message": GENERIC_RESPONSE
    }), 202


@recovery_bp.post("/reset-password")
def reset_password():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "A JSON object is required."
        }), 400

    token = data.get("token")
    password = data.get("password")

    invalid_token = {
        "error": "Invalid or expired recovery token."
    }

    if (
        not isinstance(token, str)
        or not re.fullmatch(r"[A-Za-z0-9_-]{43}", token)
    ):
        return jsonify(invalid_token), 400

    if not isinstance(password, str) or not 12 <= len(password) <= 128:
        return jsonify({
            "error": "Password must contain 12-128 characters."
        }), 400

    try:
        password.encode("utf-8")
    except UnicodeError:
        return jsonify({"error": "Invalid password."}), 400

    digest = token_digest(token)

    user_id = db.session.scalar(
        db.select(PasswordResetToken.user_id)
        .where(PasswordResetToken.token_hash == digest)
    )

    if user_id is None:
        return jsonify(invalid_token), 400

    user = db.session.scalar(
        db.select(User)
        .where(User.id == user_id)
        .with_for_update()
    )

    if user is None:
        db.session.rollback()
        return jsonify(invalid_token), 400

    claimed = db.session.execute(
        db.delete(PasswordResetToken)
        .where(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.token_hash == digest,
            PasswordResetToken.expires_at > datetime.now(timezone.utc)
        )
        .returning(PasswordResetToken.user_id)
    ).scalar_one_or_none()

    if claimed is None:
        db.session.rollback()
        return jsonify(invalid_token), 400

    user.set_password(password)
    user.session_version += 1

    db.session.commit()
    session.clear()

    return jsonify({
        "message": "Password reset successfully. Please sign in."
    }), 200
