import pytest

from flask import url_for

from app import create_app
from app.extensions import db


def post_json(client, path, data, expected=201):
    token = client.get(
        "/api/auth/csrf"
    ).get_json()["csrf_token"]

    response = client.post(
        path,
        json=data,
        headers={"X-CSRFToken": token}
    )

    assert response.status_code == expected
    return response.get_json()


def seed_account(client, username, count, journal_path):
    credentials = {
        "username": username,
        "email": f"{username}@example.com",
        "password": "learning-python-123"
    }

    post_json(
        client, "/api/auth/register", credentials
    )

    post_json(client, "/api/auth/login", {
        "identifier": username,
        "password": credentials["password"]
    }, expected=200)

    projects = []

    for index in range(count):
        project = post_json(client, "/api/projects", {
            "name": f"Project {index}"
        })["project"]

        projects.append(project["id"])

    snippets_path = (
        f"/api/projects/{projects[0]}/snippets"
    )

    for index in range(count):
        post_json(client, snippets_path, {
            "title": f"Snippet {index}",
            "code": f"x = {index}"
        })

        post_json(client, journal_path, {
            "title": f"Reflection {index}",
            "category": (
                "breakthrough" if index == 0 else
                "question" if index == 1 else
                "reflection"
            ),
            "content": "Practicing Python."
        })

        post_json(
            client,
            "/api/practice/understand-imports/attempts",
            {
                "code": "from math import sqrt\nresult = sqrt(25)",
                "used_hint": False
            }
        )

    return {
        "projects": "/api/projects",
        "snippets": snippets_path,
        "entries": journal_path,
        "attempts": "/api/practice/history",
        "empty_snippets": (
            f"/api/projects/{projects[-1]}/snippets"
        )
    }


@pytest.fixture(scope="module")
def environment():
    app = create_app({
        "TESTING": True,
        "SECRET_KEY": "pagination-test-only",
        "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:"
    })

    with app.app_context():
        db.create_all()

    with app.test_request_context():
        journal_path = url_for("journal.list_entries")

    owner = app.test_client()
    other = app.test_client()

    owner_paths = seed_account(
        owner, "pagination_owner", 5, journal_path
    )

    other_paths = seed_account(
        other, "pagination_other", 2, journal_path
    )

    yield app, owner, other, owner_paths, other_paths

    with app.app_context():
        db.session.remove()
        db.drop_all()


COLLECTIONS = ["projects", "snippets", "entries", "attempts"]


@pytest.mark.parametrize("collection", COLLECTIONS)
def test_paginated_records_and_ownership(
    environment, collection
):
    _, owner, other, owner_paths, other_paths = environment

    path = owner_paths[collection]

    response = owner.get(
        f"{path}?page=1&per_page=2"
    )

    assert response.status_code == 200
    first = response.get_json()

    assert len(first[collection]) == 2
    assert first["pagination"] == {
        "page": 1,
        "per_page": 2,
        "total": 5,
        "pages": 3,
        "has_next": True,
        "has_prev": False
    }

    second = owner.get(
        f"{path}?page=2&per_page=2"
    ).get_json()

    third = owner.get(
        f"{path}?page=3&per_page=2"
    ).get_json()

    assert len(second[collection]) == 2
    assert len(third[collection]) == 1
    assert third["pagination"]["has_next"] is False

    records = (
        first[collection]
        + second[collection]
        + third[collection]
    )

    owner_ids = {item["id"] for item in records}

    assert len(owner_ids) == 5

    other_data = other.get(
        other_paths[collection]
    ).get_json()

    assert other_data["pagination"]["total"] == 2

    other_ids = {
        item["id"] for item in other_data[collection]
    }

    assert owner_ids.isdisjoint(other_ids)


@pytest.mark.parametrize("collection", COLLECTIONS)
def test_defaults_and_empty_page(environment, collection):
    _, owner, _, paths, _ = environment

    path = paths[collection]

    result = owner.get(path).get_json()

    expected_size = 30 if collection == "attempts" else 20

    assert result["pagination"]["page"] == 1
    assert result["pagination"]["per_page"] == expected_size

    response = owner.get(
        f"{path}?page=4&per_page=2"
    )

    assert response.status_code == 200

    result = response.get_json()

    assert result[collection] == []
    assert result["pagination"]["total"] == 5
    assert result["pagination"]["has_next"] is False


@pytest.mark.parametrize("collection", COLLECTIONS)
def test_invalid_parameters(environment, collection):
    _, owner, _, paths, _ = environment

    invalid = [
        "page=0",
        "page=-1",
        "page=abc",
        "page=1.5",
        "page=1000001",
        "page=1&page=2",
        "per_page=0",
        "per_page=101",
        "per_page=invalid",
        "per_page=10&per_page=20"
    ]

    for query in invalid:
        response = owner.get(
            f"{paths[collection]}?{query}"
        )

        assert response.status_code == 400
        assert "error" in response.get_json()


@pytest.mark.parametrize("collection", COLLECTIONS)
def test_unauthenticated_access(environment, collection):
    app, _, _, paths, _ = environment
    anonymous = app.test_client()

    response = anonymous.get(
        f"{paths[collection]}?page=1&per_page=2"
    )

    assert response.status_code == 401


def test_cross_account_snippet_pagination(environment):
    _, _, other, paths, _ = environment

    response = other.get(
        f"{paths['snippets']}?page=1&per_page=2"
    )

    assert response.status_code == 404


def test_empty_collection(environment):
    _, owner, _, paths, _ = environment

    response = owner.get(paths["empty_snippets"])

    assert response.status_code == 200

    result = response.get_json()

    assert result["snippets"] == []
    assert result["pagination"]["total"] == 0
    assert result["pagination"]["pages"] == 0


def test_journal_global_summary(environment):
    _, owner, other, paths, other_paths = environment

    result = owner.get(
        f"{paths['entries']}?category=question&per_page=1"
    ).get_json()

    assert result["pagination"]["total"] == 1

    assert result["summary"] == {
        "total": 5,
        "breakthroughs": 1,
        "questions": 1
    }

    other_result = other.get(
        other_paths["entries"]
    ).get_json()

    assert other_result["summary"]["total"] == 2


def test_journal_search_and_category(environment):
    _, owner, _, paths, _ = environment
    path = paths["entries"]

    result = owner.get(path, query_string={
        "search": "REFLECTION 4",
        "category": "reflection",
        "per_page": 1
    }).get_json()

    assert result["pagination"]["total"] == 1
    assert result["entries"][0]["title"] == "Reflection 4"

    result = owner.get(path, query_string={
        "category": "reflection",
        "page": 2,
        "per_page": 1
    }).get_json()

    assert result["pagination"]["total"] == 3
    assert len(result["entries"]) == 1
    assert result["summary"]["total"] == 5

    result = owner.get(path, query_string={
        "search": "%"
    }).get_json()

    assert result["entries"] == []


def test_invalid_journal_filters(environment):
    _, owner, _, paths, _ = environment

    for query in (
        {"category": "unknown"},
        {"search": "x" * 201},
        {"search": "\x00"}
    ):
        response = owner.get(
            paths["entries"],
            query_string=query
        )

        assert response.status_code == 400


@pytest.mark.parametrize("collection", COLLECTIONS)
def test_pagination_preserves_order(environment, collection):
    _, owner, _, paths, _ = environment
    path = paths[collection]

    full = owner.get(
        f"{path}?per_page=100"
    ).get_json()

    first = owner.get(
        f"{path}?per_page=2&page=1"
    ).get_json()

    second = owner.get(
        f"{path}?per_page=2&page=2"
    ).get_json()

    all_ids = [item["id"] for item in full[collection]]
    first_ids = [item["id"] for item in first[collection]]
    second_ids = [item["id"] for item in second[collection]]

    if collection == "attempts":
        expected = list(reversed(all_ids))

        assert first_ids == list(reversed(expected[:2]))
        assert second_ids == list(reversed(expected[2:4]))
    else:
        assert first_ids == all_ids[:2]
        assert second_ids == all_ids[2:4]
