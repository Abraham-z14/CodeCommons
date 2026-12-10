import pytest
from sqlalchemy.exc import SQLAlchemyError

from app import create_app
from app.extensions import db


@pytest.fixture
def client():
    app = create_app({
        "TESTING": True,
        "SECRET_KEY": "test-only-secret",
        "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:"
    })

    return app.test_client()


def test_health_check(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.get_json() == {
        "application": "CodeCommons",
        "status": "healthy",
        "database": "connected"
    }


def test_database_unavailable(client, monkeypatch):
    def unavailable(*args, **kwargs):
        raise SQLAlchemyError("Simulated connection failure")

    monkeypatch.setattr(db.session, "execute", unavailable)

    response = client.get("/api/health")

    assert response.status_code == 503
    assert response.get_json()["database"] == "unavailable"
