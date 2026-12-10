import pytest

from app import create_app
from app.extensions import db


@pytest.fixture
def client():
    app = create_app({
        "TESTING": True,
        "SECRET_KEY": "test-only-secret",
        "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:"
    })

    with app.app_context():
        db.create_all()

    yield app.test_client()

    with app.app_context():
        db.session.remove()
        db.drop_all()


ACCOUNT = {
    "username": "learner",
    "email": "learner@example.com",
    "password": "learning-python-123"
}


def post_json(client, path, data):
    response = client.get("/api/auth/csrf")
    token = response.get_json()["csrf_token"]

    return client.post(
        path,
        json=data,
        headers={"X-CSRFToken": token}
    )


def register_account(client):
    return post_json(
        client,
        "/api/auth/register",
        ACCOUNT
    )


def test_registration(client):
    response = register_account(client)

    assert response.status_code == 201

    user = response.get_json()["user"]

    assert user["username"] == ACCOUNT["username"]
    assert user["email"] == ACCOUNT["email"]
    assert "password" not in user
    assert "password_hash" not in user


def test_duplicate_email(client):
    register_account(client)

    response = post_json(
        client,
        "/api/auth/register",
        {**ACCOUNT, "username": "another_user"}
    )

    assert response.status_code == 409


def test_duplicate_username(client):
    register_account(client)

    response = post_json(
        client,
        "/api/auth/register",
        {**ACCOUNT, "email": "another@example.com"}
    )

    assert response.status_code == 409


def test_invalid_email(client):
    response = post_json(
        client,
        "/api/auth/register",
        {**ACCOUNT, "email": "invalid-email"}
    )

    assert response.status_code == 400


def test_short_password(client):
    response = post_json(
        client,
        "/api/auth/register",
        {**ACCOUNT, "password": "short"}
    )

    assert response.status_code == 400


def test_incorrect_password(client):
    register_account(client)

    response = post_json(
        client,
        "/api/auth/login",
        {
            "email": ACCOUNT["email"],
            "password": "wrong-password"
        }
    )

    assert response.status_code == 401


def test_unauthenticated_access(client):
    response = client.get("/api/auth/me")

    assert response.status_code == 401


def test_login_session_and_logout(client):
    register_account(client)

    response = post_json(
        client,
        "/api/auth/login",
        {
            "email": ACCOUNT["email"],
            "password": ACCOUNT["password"]
        }
    )

    assert response.status_code == 200

    response = client.get("/api/auth/me")

    assert response.status_code == 200
    assert response.get_json()["user"]["username"] == "learner"

    response = post_json(
        client,
        "/api/auth/logout",
        {}
    )

    assert response.status_code == 200
    assert client.get("/api/auth/me").status_code == 401


def test_missing_csrf_token(client):
    response = client.post(
        "/api/auth/register",
        json=ACCOUNT
    )

    assert response.status_code == 400
    assert "error" in response.get_json()
