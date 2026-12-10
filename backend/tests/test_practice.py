import pytest

from test_projects import (
    app,
    authenticated_client,
    send_json,
)

from app.services.practice import (
    EXERCISES,
    get_exercise,
    grade_exercise,
)


@pytest.mark.parametrize(
    "exercise",
    EXERCISES,
    ids=[item["id"] for item in EXERCISES]
)
def test_correct_exercise_solutions(exercise):
    result = grade_exercise(
        exercise,
        exercise["expected"]
    )

    assert result["score"] == 100
    assert result["completed"] is True


def test_partial_credit():
    exercise = get_exercise("understand-imports")

    result = grade_exercise(
        exercise,
        "from math import sqrt\nresult = sqrt(16)"
    )

    assert result["score"] == 50
    assert result["completed"] is False


def test_invalid_syntax():
    exercise = get_exercise("repair-parenthesis")

    result = grade_exercise(
        exercise,
        exercise["starter_code"]
    )

    assert result["score"] == 0
    assert result["syntax_valid"] is False


def test_formatting_does_not_change_score():
    exercise = get_exercise("understand-imports")

    result = grade_exercise(
        exercise,
        "# My solution\nfrom math import sqrt\n\n"
        "result = sqrt( 25 )"
    )

    assert result["score"] == 100


def test_practice_code_not_executed(tmp_path):
    exercise = get_exercise("understand-imports")
    target = tmp_path / "practice-execution.txt"

    result = grade_exercise(
        exercise,
        exercise["expected"]
        + f"\nopen({str(target)!r}, 'w').write('executed')"
    )

    assert not target.exists()
    assert result["completed"] is False


def submit(client, exercise_id, code, used_hint=False):
    return send_json(
        client,
        "POST",
        f"/api/practice/{exercise_id}/attempts",
        {
            "code": code,
            "used_hint": used_hint,
        }
    )


def test_practice_catalog(app):
    client = authenticated_client(app)

    response = client.get("/api/practice")
    data = response.get_json()

    assert response.status_code == 200
    assert len(data["exercises"]) == 8
    assert data["summary"]["xp"] == 0
    assert data["summary"]["attempts"] == 0

    for exercise in data["exercises"]:
        assert "expected" not in exercise


def test_completion_and_no_xp_farming(app):
    client = authenticated_client(app)
    exercise = get_exercise("repair-parenthesis")

    for _ in range(2):
        response = submit(
            client,
            exercise["id"],
            exercise["expected"],
            used_hint=True
        )

        assert response.status_code == 201
        assert response.get_json()["result"]["score"] == 100
        assert response.get_json()["progress"]["xp"] == 10

    summary = client.get(
        "/api/practice"
    ).get_json()["summary"]

    assert summary["xp"] == 10
    assert summary["completed"] == 1
    assert summary["attempts"] == 2


def test_best_score_preserved(app):
    client = authenticated_client(app)
    exercise = get_exercise("understand-imports")

    assert submit(
        client,
        exercise["id"],
        exercise["expected"]
    ).status_code == 201

    response = submit(
        client,
        exercise["id"],
        "from math import sqrt\nresult = sqrt(16)"
    )

    progress = response.get_json()["progress"]

    assert progress["best_score"] == 100
    assert progress["latest_score"] == 50
    assert progress["completed"] is True
    assert progress["xp"] == 10


def test_progress_is_private(app):
    first = authenticated_client(
        app, username="first"
    )

    second = authenticated_client(
        app, username="second"
    )

    exercise = get_exercise("repair-parenthesis")

    assert submit(
        first,
        exercise["id"],
        exercise["expected"]
    ).status_code == 201

    summary = second.get(
        "/api/practice"
    ).get_json()["summary"]

    assert summary["attempts"] == 0
    assert summary["xp"] == 0


def test_unknown_exercise(app):
    client = authenticated_client(app)

    response = submit(
        client,
        "does-not-exist",
        "print('Hello')"
    )

    assert response.status_code == 404


def test_unauthenticated_practice(app):
    client = app.test_client()

    assert client.get("/api/practice").status_code == 401

    response = submit(
        client,
        "repair-parenthesis",
        "print('Hello')"
    )

    assert response.status_code == 401


def test_practice_csrf_protection(app):
    client = authenticated_client(app)

    response = client.post(
        "/api/practice/repair-parenthesis/attempts",
        json={"code": "print('Hello')"}
    )

    assert response.status_code == 400


def test_assisted_and_independent_progress(app):
    client = authenticated_client(app)
    exercise = get_exercise("repair-parenthesis")

    for used_hint in (True, False):
        response = submit(
            client,
            exercise["id"],
            exercise["expected"],
            used_hint=used_hint
        )

        assert response.status_code == 201

    progress = response.get_json()["progress"]

    assert progress["assisted_completions"] == 1
    assert progress["independent_completions"] == 1
    assert progress["xp"] == 10


def test_practice_history_is_private(app):
    first = authenticated_client(
        app, username="history_first"
    )

    second = authenticated_client(
        app, username="history_second"
    )

    exercise = get_exercise("understand-imports")

    assert submit(
        first,
        exercise["id"],
        exercise["expected"],
        used_hint=True
    ).status_code == 201

    history = first.get(
        "/api/practice/history"
    ).get_json()["attempts"]

    assert len(history) == 1
    assert history[0]["score"] == 100
    assert history[0]["used_hint"] is True

    assert second.get(
        "/api/practice/history"
    ).get_json()["attempts"] == []

    assert app.test_client().get(
        "/api/practice/history"
    ).status_code == 401


def test_balanced_exercise_catalog():
    categories = (
        "incorrect",
        "warning",
        "simplification",
        "learning",
    )

    for category in categories:
        assert sum(
            exercise["category"] == category
            for exercise in EXERCISES
        ) == 2

    ids = [exercise["id"] for exercise in EXERCISES]

    assert len(ids) == len(set(ids))


def test_original_exercise_ids_preserved():
    original_ids = (
        "repair-parenthesis",
        "strengthen-exception",
        "simplify-boolean",
        "understand-imports",
    )

    for exercise_id in original_ids:
        assert get_exercise(exercise_id) is not None
