from test_projects import (
    app,
    send_json,
    authenticated_client,
    create_project,
)

from app.extensions import db
from app.models import CodeSnippet


def create_snippet(client, project_id):
    response = send_json(
        client,
        "POST",
        f"/api/projects/{project_id}/snippets",
        {
            "title": "Python Loops",
            "code": "for i in range(5):\n    print(i)\n"
        }
    )

    assert response.status_code == 201
    return response.get_json()["snippet"]


def test_create_and_read_snippet(app):
    client = authenticated_client(app)
    project = create_project(client)
    snippet = create_snippet(client, project["id"])

    base = f"/api/projects/{project['id']}/snippets"

    response = client.get(f"{base}/{snippet['id']}")

    assert response.status_code == 200
    assert response.get_json()["snippet"] == snippet
    assert snippet["language"] == "python"

    response = client.get(base)

    assert response.status_code == 200
    assert len(response.get_json()["snippets"]) == 1


def test_update_snippet_preserves_formatting(app):
    client = authenticated_client(app)
    project = create_project(client)
    snippet = create_snippet(client, project["id"])

    path = (
        f"/api/projects/{project['id']}"
        f"/snippets/{snippet['id']}"
    )

    code = "\ndef greet():\n    print('Hello')\n\n"

    response = send_json(
        client, "PATCH", path, {"code": code}
    )

    assert response.status_code == 200

    updated = response.get_json()["snippet"]

    assert updated["code"] == code
    assert updated["title"] == snippet["title"]


def test_delete_snippet(app):
    client = authenticated_client(app)
    project = create_project(client)
    snippet = create_snippet(client, project["id"])

    path = (
        f"/api/projects/{project['id']}"
        f"/snippets/{snippet['id']}"
    )

    assert send_json(client, "DELETE", path).status_code == 204
    assert client.get(path).status_code == 404


def test_invalid_snippet_fields(app):
    client = authenticated_client(app)
    project = create_project(client)

    path = f"/api/projects/{project['id']}/snippets"

    invalid_payloads = [
        {"title": ""},
        {"title": "x" * 121},
        {"title": "Test", "code": 123},
        {"title": "Test", "code": "x" * 50001},
        {"title": "Test", "language": "javascript"},
        {"title": "Test", "project_id": 999}
    ]

    for payload in invalid_payloads:
        response = send_json(
            client, "POST", path, payload
        )

        assert response.status_code == 400

    assert client.get(path).get_json()["snippets"] == []


def test_incorrect_python_can_be_saved(app):
    client = authenticated_client(app)
    project = create_project(client)

    response = send_json(
        client,
        "POST",
        f"/api/projects/{project['id']}/snippets",
        {
            "title": "Learning From Errors",
            "code": "for i in range(5)\n    print(i)"
        }
    )

    assert response.status_code == 201


def test_cross_account_snippet_access_denied(app):
    owner = authenticated_client(app, "owner")
    other = authenticated_client(app, "other")

    project = create_project(owner)
    snippet = create_snippet(owner, project["id"])

    base = f"/api/projects/{project['id']}/snippets"
    path = f"{base}/{snippet['id']}"

    assert other.get(base).status_code == 404
    assert other.get(path).status_code == 404

    assert send_json(
        other, "POST", base, {"title": "Unauthorized"}
    ).status_code == 404

    assert send_json(
        other, "PATCH", path, {"code": "changed"}
    ).status_code == 404

    assert send_json(
        other, "DELETE", path
    ).status_code == 404

    assert owner.get(path).get_json()["snippet"] == snippet


def test_wrong_parent_project_rejected(app):
    client = authenticated_client(app)

    first = create_project(client, "First Project")
    second = create_project(client, "Second Project")

    snippet = create_snippet(client, first["id"])

    path = (
        f"/api/projects/{second['id']}"
        f"/snippets/{snippet['id']}"
    )

    assert client.get(path).status_code == 404


def test_project_deletion_cascades_to_snippets(app):
    client = authenticated_client(app)
    project = create_project(client)
    snippet = create_snippet(client, project["id"])

    response = send_json(
        client, "DELETE",
        f"/api/projects/{project['id']}"
    )

    assert response.status_code == 204

    with app.app_context():
        assert db.session.get(
            CodeSnippet, snippet["id"]
        ) is None


def test_unauthenticated_snippet_access(app):
    client = app.test_client()

    assert client.get(
        "/api/projects/1/snippets"
    ).status_code == 401


def test_snippet_csrf_protection(app):
    client = authenticated_client(app)
    project = create_project(client)

    response = client.post(
        f"/api/projects/{project['id']}/snippets",
        json={"title": "Missing token"}
    )

    assert response.status_code == 400
