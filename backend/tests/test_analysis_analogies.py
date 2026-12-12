import pytest

from test_projects import (
    app,
    authenticated_client,
)

from test_analysis import analyze


@pytest.mark.parametrize(
    "code, category, expected_phrase",
    [
        (
            "print('Hello'",
            "incorrect",
            "opening a door",
        ),
        (
            "if True\n    pass",
            "incorrect",
            "recipe heading",
        ),
        (
            "if True:\npass",
            "incorrect",
            "organizing an outline",
        ),
        (
            "return 42",
            "incorrect",
            "returning a package",
        ),
        (
            "x =",
            "incorrect",
            "grammar rules",
        ),
        (
            "try:\n    pass\nexcept:\n    pass",
            "warning",
            "mechanic",
        ),
        (
            "def collect(items=[]):\n    return items",
            "warning",
            "shopping basket",
        ),
        (
            "def ready(value):\n"
            "    if value:\n"
            "        return True\n"
            "    else:\n"
            "        return False",
            "simplification",
            "light is on",
        ),
        (
            "from math import *",
            "learning",
            "toolbox",
        ),
    ],
)
def test_diagnostic_analogy(
    app, code, category, expected_phrase
):
    client = authenticated_client(app)

    response = analyze(client, code)

    assert response.status_code == 200

    finding = response.get_json()["diagnostics"][0]

    assert finding["category"] == category
    assert isinstance(finding["analogy"], str)
    assert expected_phrase in finding["analogy"]
    assert finding["explanation"]
    assert finding["hint"]


def test_valid_code_has_no_unnecessary_analogies(app):
    client = authenticated_client(app)

    response = analyze(client, "print('Hello')")

    assert response.status_code == 200
    assert response.get_json()["diagnostics"] == []
