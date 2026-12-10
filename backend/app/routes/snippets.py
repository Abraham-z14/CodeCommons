from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from ..extensions import db
from ..models import Project, CodeSnippet
from .projects import find_owned_project


snippets_bp = Blueprint("snippets", __name__)


def serialize_snippet(snippet):
    return {
        "id": snippet.id,
        "project_id": snippet.project_id,
        "title": snippet.title,
        "language": snippet.language,
        "code": snippet.code,
        "created_at": snippet.created_at.isoformat(),
        "updated_at": snippet.updated_at.isoformat()
    }


def find_owned_snippet(project_id, snippet_id):
    return db.session.scalar(
        db.select(CodeSnippet)
        .join(Project)
        .where(
            CodeSnippet.id == snippet_id,
            CodeSnippet.project_id == project_id,
            Project.user_id == current_user.id
        )
    )


def validate_snippet(data, partial=False):
    if not isinstance(data, dict):
        return None, "A JSON object is required."

    if set(data) - {"title", "language", "code"}:
        return None, "Unsupported snippet fields."

    if partial and not data:
        return None, "At least one field is required."

    values = {}

    if not partial or "title" in data:
        title = data.get("title")

        if not isinstance(title, str):
            return None, "Snippet title is required."

        title = title.strip()

        if not 1 <= len(title) <= 120 or "\x00" in title:
            return None, "Enter a valid title of 1-120 characters."

        values["title"] = title

    if not partial or "language" in data:
        language = data.get("language", "python")

        if language != "python":
            return None, "Python is currently the supported language."

        values["language"] = language

    if not partial or "code" in data:
        code = data.get("code", "")

        if not isinstance(code, str):
            return None, "Code must be text."

        if len(code) > 50000 or "\x00" in code:
            return None, "Code exceeds the allowed limit or contains invalid characters."

        values["code"] = code

    return values, None


@snippets_bp.get("")
@login_required
def list_snippets(project_id):
    project = find_owned_project(project_id)

    if project is None:
        return jsonify({"error": "Project not found."}), 404

    snippets = db.session.scalars(
        db.select(CodeSnippet)
        .where(CodeSnippet.project_id == project.id)
        .order_by(CodeSnippet.updated_at.desc(), CodeSnippet.id.desc())
    ).all()

    return jsonify({
        "snippets": [
            serialize_snippet(snippet)
            for snippet in snippets
        ]
    }), 200


@snippets_bp.post("")
@login_required
def create_snippet(project_id):
    project = find_owned_project(project_id)

    if project is None:
        return jsonify({"error": "Project not found."}), 404

    values, error = validate_snippet(
        request.get_json(silent=True)
    )

    if error:
        return jsonify({"error": error}), 400

    snippet = CodeSnippet(
        project_id=project.id,
        **values
    )

    db.session.add(snippet)
    db.session.commit()

    return jsonify({
        "snippet": serialize_snippet(snippet)
    }), 201


@snippets_bp.get("/<int:snippet_id>")
@login_required
def get_snippet(project_id, snippet_id):
    snippet = find_owned_snippet(project_id, snippet_id)

    if snippet is None:
        return jsonify({"error": "Snippet not found."}), 404

    return jsonify({
        "snippet": serialize_snippet(snippet)
    }), 200


@snippets_bp.patch("/<int:snippet_id>")
@login_required
def update_snippet(project_id, snippet_id):
    snippet = find_owned_snippet(project_id, snippet_id)

    if snippet is None:
        return jsonify({"error": "Snippet not found."}), 404

    values, error = validate_snippet(
        request.get_json(silent=True),
        partial=True
    )

    if error:
        return jsonify({"error": error}), 400

    for field, value in values.items():
        setattr(snippet, field, value)

    db.session.commit()

    return jsonify({
        "snippet": serialize_snippet(snippet)
    }), 200


@snippets_bp.delete("/<int:snippet_id>")
@login_required
def delete_snippet(project_id, snippet_id):
    snippet = find_owned_snippet(project_id, snippet_id)

    if snippet is None:
        return jsonify({"error": "Snippet not found."}), 404

    db.session.delete(snippet)
    db.session.commit()

    return "", 204
