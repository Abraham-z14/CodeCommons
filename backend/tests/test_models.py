import pytest

from sqlalchemy.exc import IntegrityError

from app import create_app
from app.extensions import db
from app.models import User, Project, CodeSnippet


@pytest.fixture
def database():
    app = create_app({
        "TESTING": True,
        "SECRET_KEY": "test-only-secret",
        "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:"
    })

    with app.app_context():
        db.create_all()
        yield db
        db.session.remove()
        db.drop_all()


def create_user():
    user = User(
        username="learner",
        email="learner@example.com"
    )
    user.set_password("test-password")
    db.session.add(user)
    db.session.commit()
    return user


def test_password_hashing(database):
    user = create_user()

    assert user.password_hash != "test-password"
    assert user.check_password("test-password")
    assert not user.check_password("wrong-password")


def test_project_ownership(database):
    user = create_user()

    project = Project(
        name="Python Fundamentals",
        user=user
    )

    db.session.add(project)
    db.session.commit()

    assert project.user_id == user.id
    assert project in user.projects


def test_snippet_relationship(database):
    user = create_user()

    project = Project(
        name="Python Practice",
        user=user
    )

    snippet = CodeSnippet(
        title="Hello World",
        code='print("Hello, World!")',
        project=project
    )

    db.session.add(project)
    db.session.commit()

    assert snippet.project_id == project.id
    assert snippet.language == "python"
    assert snippet in project.snippets


def test_duplicate_email_rejected(database):
    user = create_user()

    duplicate = User(
        username="another_learner",
        email=user.email
    )
    duplicate.set_password("another-password")

    db.session.add(duplicate)

    with pytest.raises(IntegrityError):
        db.session.commit()

    db.session.rollback()


def test_project_deletion_removes_snippets(database):
    user = create_user()

    project = Project(
        name="Temporary Project",
        user=user
    )

    snippet = CodeSnippet(
        title="Temporary Snippet",
        code="x = 10",
        project=project
    )

    db.session.add(project)
    db.session.commit()

    snippet_id = snippet.id

    db.session.delete(project)
    db.session.commit()

    assert db.session.get(CodeSnippet, snippet_id) is None
