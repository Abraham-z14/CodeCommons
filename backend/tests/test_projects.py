import pytest

from app import create_app
from app.extensions import db


@pytest.fixture
def app():
    application = create_app({
        "TESTING": True,
        "SECRET_KEY": "test-only-secret",
        "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:"
    })

    with application.app_context():
        db.create_all()

    yield application

    with application.app_context():
        db.session.remove()
        db.drop_all()


def send_json(client, method, path, data=None):
    token = client.get(
        "/api/auth/csrf"
    ).get_json()["csrf_token"]

    return client.open(
        path,
        method=method,
        json=data,
        headers={"X-CSRFToken": token}
    )


def authenticated_client(app, username="learner"):
    client = app.test_client()

    account = {
        "username": username,
        "email": f"{username}@example.com",
        "password": "learning-python-123"
    }

    response = send_json(
        client, "POST", "/api/auth/register", account
    )
    assert response.status_code == 201

    response = send_json(
        client, "POST", "/api/auth/login", {
            "email": account["email"],
            "password": account["password"]
        }
    )
    assert response.status_code == 200

    return client


def create_project(client, name="Python Fundamentals"):
    response = send_json(
        client, "POST", "/api/projects", {
            "name": name,
            "description": "My learning project."
        }
    )

    assert response.status_code == 201
    return response.get_json()["project"]


def test_create_and_read_project(app):
    client = authenticated_client(app)
    project = create_project(client)

    response = client.get(
        f"/api/projects/{project['id']}"
    )

    assert response.status_code == 200
    assert response.get_json()["project"]["name"] == project["name"]

    response = client.get("/api/projects")

    assert response.status_code == 200
    assert len(response.get_json()["projects"]) == 1


def test_update_project(app):
    client = authenticated_client(app)
    project = create_project(client)

    response = send_json(
        client, "PATCH",
        f"/api/projects/{project['id']}",
        {"name": "Advanced Python"}
    )

    assert response.status_code == 200

    updated = response.get_json()["project"]

    assert updated["name"] == "Advanced Python"
    assert updated["description"] == project["description"]


def test_delete_project(app):
    client = authenticated_client(app)
    project = create_project(client)

    path = f"/api/projects/{project['id']}"

    response = send_json(client, "DELETE", path)

    assert response.status_code == 204
    assert client.get(path).status_code == 404
    assert client.get("/api/projects").get_json()["projects"] == []


def test_invalid_project_name(app):
    client = authenticated_client(app)

    for name in ("", "   ", "x" * 121, None, 123):
        response = send_json(
            client, "POST", "/api/projects",
            {"name": name}
        )

        assert response.status_code == 400

    assert client.get("/api/projects").get_json()["projects"] == []


def test_invalid_update_preserves_project(app):
    client = authenticated_client(app)
    project = create_project(client)

    path = f"/api/projects/{project['id']}"

    response = send_json(
        client, "PATCH", path,
        {"name": "Changed", "description": 123}
    )

    assert response.status_code == 400
    assert client.get(path).get_json()["project"]["name"] == project["name"]


def test_ownership_cannot_be_assigned(app):
    client = authenticated_client(app)

    response = send_json(
        client, "POST", "/api/projects",
        {"name": "Invalid ownership", "user_id": 999}
    )

    assert response.status_code == 400


def test_cross_account_access_denied(app):
    owner = authenticated_client(app, "owner")
    other = authenticated_client(app, "other")

    project = create_project(owner)
    path = f"/api/projects/{project['id']}"

    assert other.get("/api/projects").get_json()["projects"] == []
    assert other.get(path).status_code == 404

    response = send_json(
        other, "PATCH", path,
        {"name": "Unauthorized change"}
    )
    assert response.status_code == 404

    response = send_json(other, "DELETE", path)
    assert response.status_code == 404

    assert owner.get(path).get_json()["project"]["name"] == project["name"]


def test_unauthenticated_project_access(app):
    client = app.test_client()

    assert client.get("/api/projects").status_code == 401

    response = send_json(
        client, "POST", "/api/projects",
        {"name": "Unauthorized project"}
    )

    assert response.status_code == 401


def test_project_csrf_protection(app):
    client = authenticated_client(app)

    response = client.post(
        "/api/projects",
        json={"name": "Missing CSRF token"}
    )

    assert response.status_code == 400
