from test_projects import (
    app,
    authenticated_client,
    send_json,
)


def analyze(client, code):
    return send_json(
        client,
        "POST",
        "/api/analysis",
        {
            "language": "python",
            "code": code,
        }
    )


def test_valid_python(app):
    client = authenticated_client(app)

    response = analyze(client, "print('Hello')")

    assert response.status_code == 200
    assert response.get_json()["syntax_valid"] is True
    assert response.get_json()["diagnostics"] == []


def test_syntax_error(app):
    client = authenticated_client(app)

    response = analyze(
        client,
        "name = 'Abe'\nprint(name"
    )

    result = response.get_json()

    assert response.status_code == 200
    assert result["syntax_valid"] is False
    assert result["diagnostics"][0]["category"] == "incorrect"
    assert result["diagnostics"][0]["line"] == 2


def test_return_outside_function(app):
    client = authenticated_client(app)

    response = analyze(client, "return 42")

    assert response.status_code == 200
    assert response.get_json()["syntax_valid"] is False


def test_mutable_default(app):
    client = authenticated_client(app)

    response = analyze(
        client,
        "def collect(items=[]):\n    return items"
    )

    diagnostics = response.get_json()["diagnostics"]

    assert response.status_code == 200
    assert diagnostics[0]["category"] == "warning"
    assert diagnostics[0]["title"] == "Mutable default argument"


def test_bare_except(app):
    client = authenticated_client(app)

    response = analyze(
        client,
        "try:\n    pass\nexcept:\n    pass"
    )

    diagnostics = response.get_json()["diagnostics"]

    assert diagnostics[0]["category"] == "warning"
    assert diagnostics[0]["line"] == 3


def test_boolean_simplification(app):
    client = authenticated_client(app)

    response = analyze(
        client,
        "def ready(value):\n"
        "    if value:\n"
        "        return True\n"
        "    else:\n"
        "        return False"
    )

    diagnostics = response.get_json()["diagnostics"]

    assert diagnostics[0]["category"] == "simplification"


def test_learning_opportunity(app):
    client = authenticated_client(app)

    response = analyze(client, "from math import *")

    diagnostics = response.get_json()["diagnostics"]

    assert diagnostics[0]["category"] == "learning"


def test_code_is_never_executed(app, tmp_path):
    client = authenticated_client(app)

    target = tmp_path / "execution-test.txt"

    response = analyze(
        client,
        f"open({str(target)!r}, 'w').write('executed')\n"
        "raise RuntimeError('Should never execute')"
    )

    assert response.status_code == 200
    assert not target.exists()


def test_oversized_code_rejected(app):
    client = authenticated_client(app)

    response = analyze(client, "x" * 50_001)

    assert response.status_code == 400


def test_unsupported_language(app):
    client = authenticated_client(app)

    response = send_json(
        client,
        "POST",
        "/api/analysis",
        {
            "language": "javascript",
            "code": "console.log('Hello')",
        }
    )

    assert response.status_code == 400


def test_unauthenticated_analysis(app):
    client = app.test_client()

    response = analyze(client, "print('Hello')")

    assert response.status_code == 401


def test_analysis_csrf_protection(app):
    client = authenticated_client(app)

    response = client.post(
        "/api/analysis",
        json={"code": "print('Hello')"}
    )

    assert response.status_code == 400


def test_common_syntax_error_examples(app):
    client = authenticated_client(app)

    cases = [
        (
            'print("Hello"',
            'print("Hello")'
        ),
        (
            'if True\n    pass',
            'if True:\n    print("Ready")'
        ),
        (
            'return 42',
            'def answer():\n    return 42'
        ),
    ]

    for code, expected in cases:
        response = analyze(client, code)
        result = response.get_json()

        assert response.status_code == 200
        assert result["syntax_valid"] is False
        assert result["diagnostics"][0]["example"] == expected


def test_unknown_syntax_error_has_no_guessed_example(app):
    client = authenticated_client(app)

    response = analyze(client, "x =")

    assert response.status_code == 200
    assert response.get_json()["diagnostics"][0]["example"] == ""
