import re

from flask import Blueprint, jsonify, request, session
from flask_login import (
    current_user,
    login_user,
    logout_user,
    login_required,
)
from flask_wtf.csrf import generate_csrf, CSRFError
from sqlalchemy.exc import IntegrityError

from ..extensions import db, login_manager
from ..models import User


auth_bp = Blueprint("auth", __name__)


@login_manager.user_loader
def load_user(session_id):
    try:
        user_id, version = map(int, session_id.split(":"))

        if not 1 <= user_id <= 2147483647:
            return None

    except (ValueError, TypeError, AttributeError):
        return None

    user = db.session.get(User, user_id)

    if user is None or user.session_version != version:
        return None

    return user


@login_manager.unauthorized_handler
def unauthorized():
    return jsonify({
        "error": "Authentication required."
    }), 401


@auth_bp.app_errorhandler(CSRFError)
def handle_csrf_error(error):
    return jsonify({
        "error": "Invalid or missing security token."
    }), 400


def serialize_user(user):
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "created_at": user.created_at.isoformat()
    }


@auth_bp.get("/csrf")
def csrf_token():
    response = jsonify({
        "csrf_token": generate_csrf()
    })
    response.headers["Cache-Control"] = "no-store"
    return response


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "A JSON object is required."
        }), 400

    username = data.get("username", "")
    email = data.get("email", "")
    password = data.get("password", "")

    if not all(
        isinstance(value, str)
        for value in (username, email, password)
    ):
        return jsonify({
            "error": "Invalid account information."
        }), 400

    username = username.strip().lower()
    email = email.strip().lower()

    if not re.fullmatch(r"[a-z0-9_]{3,80}", username):
        return jsonify({
            "error": (
                "Username must contain 3-80 letters, "
                "numbers or underscores."
            )
        }), 400

    if len(email) > 255 or not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+", email
    ):
        return jsonify({
            "error": "Enter a valid email address."
        }), 400

    if not 12 <= len(password) <= 128:
        return jsonify({
            "error": "Password must contain 12-128 characters."
        }), 400

    user = User(username=username, email=email)
    user.set_password(password)

    db.session.add(user)

    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "error": "Username or email is already registered."
        }), 409

    return jsonify({
        "message": "Account created successfully.",
        "user": serialize_user(user)
    }), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "A JSON object is required."
        }), 400

    identifier = data.get("identifier", data.get("email", ""))
    password = data.get("password", "")

    if not isinstance(identifier, str) or not isinstance(password, str):
        return jsonify({
            "error": "Invalid credentials."
        }), 400

    identifier = identifier.strip().lower()

    if (
        not identifier
        or not password
        or len(identifier) > 255
        or len(password) > 128
        or chr(0) in identifier
    ):
        return jsonify({
            "error": "Invalid username, email or password."
        }), 401

    field = User.email if "@" in identifier else User.username

    user = db.session.scalar(
        db.select(User).where(field == identifier)
    )

    if user is None or not user.check_password(password):
        return jsonify({
            "error": "Invalid username, email or password."
        }), 401

    session.clear()
    login_user(user)

    return jsonify({
        "message": "Login successful.",
        "user": serialize_user(user)
    }), 200


@auth_bp.get("/me")
@login_required
def me():
    response = jsonify({
        "user": serialize_user(current_user)
    })
    response.headers["Cache-Control"] = "no-store"
    return response


@auth_bp.post("/logout")
@login_required
def logout():
    logout_user()
    session.clear()

    return jsonify({
        "message": "Logout successful."
    }), 200
