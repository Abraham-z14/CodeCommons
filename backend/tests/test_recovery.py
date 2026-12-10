import pytest

from datetime import datetime, timedelta, timezone
from hashlib import sha256

from app import create_app
from app.extensions import db
from app.models import User, PasswordResetToken
from app.routes import recovery


ACCOUNT = {
    "username": "learner",
    "email": "learner@example.com",
    "password": "learning-python-123"
}

NEW_PASSWORD = "learning-python-456"


def post(client, path, data):
    token = client.get(
        "/api/auth/csrf"
    ).get_json()["csrf_token"]

    return client.post(
        f"/api/auth/{path}",
        json=data,
        headers={"X-CSRFToken": token}
    )


@pytest.fixture
def environment(monkeypatch):
    app = create_app({
        "TESTING": True,
        "DEBUG": True,
        "SECRET_KEY": "test-only-secret",
        "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
        "RECOVERY_MAIL_MODE": "local"
    })

    messages = []

    def capture_email(recipient, subject, body):
        messages.append({
            "recipient": recipient,
            "subject": subject,
            "body": body
        })

    monkeypatch.setattr(
        recovery, "send_recovery_email", capture_email
    )

    with app.app_context():
        db.create_all()

    client = app.test_client()

    assert post(
        client, "register", ACCOUNT
    ).status_code == 201

    yield app, client, messages

    with app.app_context():
        db.session.remove()
        db.drop_all()


def request_token(client, messages):
    response = post(
        client,
        "forgot-password",
        {"email": ACCOUNT["email"]}
    )

    assert response.status_code == 202

    return messages[-1]["body"].split(
        "#token=", 1
    )[1].split()[0]


def test_username_recovery(environment):
    app, client, messages = environment

    response = post(
        client,
        "forgot-username",
        {"email": ACCOUNT["email"]}
    )

    assert response.status_code == 202
    assert messages[-1]["recipient"] == ACCOUNT["email"]
    assert ACCOUNT["username"] in messages[-1]["body"]
    assert ACCOUNT["password"] not in messages[-1]["body"]


def test_unknown_email_generic_response(environment):
    app, client, messages = environment

    known = post(client, "forgot-password", {
        "email": ACCOUNT["email"]
    })

    unknown = post(client, "forgot-password", {
        "email": "unknown@example.com"
    })

    assert known.status_code == unknown.status_code == 202
    assert known.get_json() == unknown.get_json()
    assert len(messages) == 1


def test_reset_token_stored_as_hash(environment):
    app, client, messages = environment

    token = request_token(client, messages)

    with app.app_context():
        record = db.session.scalar(
            db.select(PasswordResetToken)
        )

        assert record.token_hash != token

        assert record.token_hash == sha256(
            token.encode()
        ).hexdigest()


def test_successful_reset_and_session_revocation(environment):
    app, client, messages = environment

    credentials = {
        "identifier": ACCOUNT["username"],
        "password": ACCOUNT["password"]
    }

    assert post(
        client, "login", credentials
    ).status_code == 200

    other_client = app.test_client()

    assert post(
        other_client, "login", credentials
    ).status_code == 200

    token = request_token(client, messages)

    response = post(client, "reset-password", {
        "token": token,
        "password": NEW_PASSWORD
    })

    assert response.status_code == 200

    assert client.get("/api/auth/me").status_code == 401
    assert other_client.get("/api/auth/me").status_code == 401

    assert post(
        client, "login", credentials
    ).status_code == 401

    assert post(client, "login", {
        **credentials,
        "password": NEW_PASSWORD
    }).status_code == 200


def test_token_cannot_be_reused(environment):
    app, client, messages = environment

    token = request_token(client, messages)

    payload = {
        "token": token,
        "password": NEW_PASSWORD
    }

    assert post(
        client, "reset-password", payload
    ).status_code == 200

    assert post(
        client, "reset-password", payload
    ).status_code == 400


def test_expired_token_rejected(environment):
    app, client, messages = environment

    token = request_token(client, messages)

    with app.app_context():
        record = db.session.scalar(
            db.select(PasswordResetToken)
        )

        record.expires_at = (
            datetime.now(timezone.utc)
            - timedelta(minutes=1)
        )

        db.session.commit()

    assert post(client, "reset-password", {
        "token": token,
        "password": NEW_PASSWORD
    }).status_code == 400


def test_new_token_replaces_previous_token(environment):
    app, client, messages = environment

    first = request_token(client, messages)
    second = request_token(client, messages)

    assert first != second

    assert post(client, "reset-password", {
        "token": first,
        "password": NEW_PASSWORD
    }).status_code == 400

    assert post(client, "reset-password", {
        "token": second,
        "password": NEW_PASSWORD
    }).status_code == 200


def test_short_password_preserves_token(environment):
    app, client, messages = environment

    token = request_token(client, messages)

    assert post(client, "reset-password", {
        "token": token,
        "password": "short"
    }).status_code == 400

    assert post(client, "reset-password", {
        "token": token,
        "password": NEW_PASSWORD
    }).status_code == 200


def test_recovery_rate_limit(environment):
    app, client, messages = environment

    for _ in range(3):
        assert post(client, "forgot-password", {
            "email": ACCOUNT["email"]
        }).status_code == 202

    assert post(client, "forgot-password", {
        "email": ACCOUNT["email"]
    }).status_code == 429

    assert len(messages) == 3


def test_recovery_csrf_protection(environment):
    app, client, messages = environment

    response = client.post(
        "/api/auth/forgot-password",
        json={"email": ACCOUNT["email"]}
    )

    assert response.status_code == 400
    assert messages == []


def test_recovery_disabled_by_default(environment):
    app, client, messages = environment

    app.config["RECOVERY_MAIL_MODE"] = "disabled"

    assert post(client, "forgot-password", {
        "email": ACCOUNT["email"]
    }).status_code == 503

    assert messages == []
