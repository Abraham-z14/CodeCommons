from test_projects import (
    app,
    authenticated_client,
    send_json,
)

from app.extensions import db
from app.models import User, JournalEntry


BASE = "/api/journal"

VALID_ENTRY = {
    "title": "Understanding Python",
    "category": "breakthrough",
    "content": "I finally understand mutable defaults.",
}


def create_entry(client, **overrides):
    response = send_json(
        client, "POST", BASE,
        {**VALID_ENTRY, **overrides}
    )

    assert response.status_code == 201
    return response.get_json()["entry"]


def test_journal_crud(app):
    client = authenticated_client(app)

    assert client.get(BASE).get_json()["entries"] == []

    entry = create_entry(client)
    path = f"{BASE}/{entry['id']}"

    assert entry["created_at"]
    assert entry["updated_at"]
    assert client.get(path).get_json()["entry"] == entry

    response = send_json(
        client, "PATCH", path,
        {"title": "My first breakthrough"}
    )

    assert response.status_code == 200

    updated = response.get_json()["entry"]

    assert updated["title"] == "My first breakthrough"
    assert updated["content"] == entry["content"]
    assert updated["category"] == entry["category"]

    assert send_json(client, "DELETE", path).status_code == 204
    assert client.get(path).status_code == 404
    assert client.get(BASE).get_json()["entries"] == []


def test_journal_list_order(app):
    client = authenticated_client(app)

    first = create_entry(client, title="First")
    second = create_entry(client, title="Second")

    entries = client.get(BASE).get_json()["entries"]

    assert [entry["id"] for entry in entries] == [
        second["id"], first["id"]
    ]


def test_cross_account_journal_access(app):
    owner = authenticated_client(app, "owner")
    other = authenticated_client(app, "other")

    entry = create_entry(owner)
    path = f"{BASE}/{entry['id']}"

    assert other.get(BASE).get_json()["entries"] == []
    assert other.get(path).status_code == 404

    assert send_json(
        other, "PATCH", path,
        {"content": "Unauthorized change"}
    ).status_code == 404

    assert send_json(
        other, "DELETE", path
    ).status_code == 404

    assert owner.get(path).get_json()["entry"] == entry


def test_journal_requires_authentication(app):
    client = app.test_client()

    assert client.get(BASE).status_code == 401
    assert client.get(f"{BASE}/1").status_code == 401

    assert send_json(
        client, "POST", BASE, VALID_ENTRY
    ).status_code == 401

    assert send_json(
        client, "PATCH", f"{BASE}/1",
        {"title": "Unauthorized"}
    ).status_code == 401

    assert send_json(
        client, "DELETE", f"{BASE}/1"
    ).status_code == 401


def test_journal_csrf_protection(app):
    client = authenticated_client(app)
    entry = create_entry(client)
    path = f"{BASE}/{entry['id']}"

    assert client.post(
        BASE, json=VALID_ENTRY
    ).status_code == 400

    assert client.patch(
        path, json={"title": "Changed"}
    ).status_code == 400

    assert client.delete(path).status_code == 400

    assert client.get(path).get_json()["entry"] == entry


def test_invalid_journal_creation(app):
    client = authenticated_client(app)

    invalid = [
        {"title": ""},
        {"title": "   "},
        {"title": "x" * 121},
        {"title": None},
        {"title": "bad\x00title"},
        {"content": ""},
        {"content": "   "},
        {"content": 123},
        {"content": "x" * 20_001},
        {"content": "bad\x00content"},
        {"category": "invalid"},
        {"category": []},
        {"user_id": 999},
        {"id": 999},
    ]

    for values in invalid:
        response = send_json(
            client, "POST", BASE,
            {**VALID_ENTRY, **values}
        )

        assert response.status_code == 400

    assert client.get(BASE).get_json()["entries"] == []


def test_invalid_update_preserves_entry(app):
    client = authenticated_client(app)
    entry = create_entry(client)
    path = f"{BASE}/{entry['id']}"

    for values in (
        {},
        {"user_id": 999},
        {"title": "Changed", "content": ""},
        {"category": "unsupported"},
    ):
        response = send_json(
            client, "PATCH", path, values
        )

        assert response.status_code == 400

    assert client.get(path).get_json()["entry"] == entry


def test_default_category(app):
    client = authenticated_client(app)

    response = send_json(
        client, "POST", BASE,
        {
            "title": "Today's learning",
            "content": "Practiced Python functions."
        }
    )

    assert response.status_code == 201
    assert response.get_json()["entry"]["category"] == "reflection"


def test_all_supported_categories(app):
    client = authenticated_client(app)

    categories = (
        "reflection",
        "breakthrough",
        "question",
        "mistake",
        "goal",
        "note",
    )

    for category in categories:
        entry = create_entry(client, category=category)
        assert entry["category"] == category

    assert len(client.get(BASE).get_json()["entries"]) == 6


def test_journal_content_limits_and_formatting(app):
    client = authenticated_client(app)

    entry = create_entry(
        client,
        title="x" * 120,
        content="x" * 20_000
    )

    assert len(entry["title"]) == 120
    assert len(entry["content"]) == 20_000

    content = "    print('Hello')\n\nMy first function."

    entry = create_entry(client, content=content)

    assert entry["content"] == content


def test_account_deletion_removes_journal_entries(app):
    client = authenticated_client(app)
    entry = create_entry(client)

    with app.app_context():
        user = db.session.scalar(
            db.select(User).where(
                User.username == "learner"
            )
        )

        db.session.delete(user)
        db.session.commit()

        assert db.session.get(
            JournalEntry, entry["id"]
        ) is None
