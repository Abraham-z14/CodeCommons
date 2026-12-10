from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from ..extensions import db
from ..models import Project


projects_bp = Blueprint("projects", __name__)


def serialize_project(project):
    return {
        "id": project.id,
        "name": project.name,
        "description": project.description,
        "created_at": project.created_at.isoformat(),
        "updated_at": project.updated_at.isoformat()
    }


def find_owned_project(project_id):
    return db.session.scalar(
        db.select(Project).where(
            Project.id == project_id,
            Project.user_id == current_user.id
        )
    )


def validate_project(data, partial=False):
    if not isinstance(data, dict):
        return None, "A JSON object is required."

    if set(data) - {"name", "description"}:
        return None, "Unsupported project fields."

    if partial and not data:
        return None, "At least one field is required."

    values = {}

    if not partial or "name" in data:
        name = data.get("name")

        if not isinstance(name, str):
            return None, "Project name is required."

        name = name.strip()

        if not 1 <= len(name) <= 120 or "\x00" in name:
            return None, "Enter a valid project name of 1-120 characters."

        values["name"] = name

    if not partial or "description" in data:
        description = data.get("description", "")

        if not isinstance(description, str):
            return None, "Description must be text."

        description = description.strip()

        if len(description) > 5000 or "\x00" in description:
            return None, "Enter a valid description of up to 5000 characters."

        values["description"] = description

    return values, None


@projects_bp.get("")
@login_required
def list_projects():
    projects = db.session.scalars(
        db.select(Project)
        .where(Project.user_id == current_user.id)
        .order_by(Project.updated_at.desc(), Project.id.desc())
    ).all()

    return jsonify({
        "projects": [
            serialize_project(project)
            for project in projects
        ]
    }), 200


@projects_bp.post("")
@login_required
def create_project():
    values, error = validate_project(
        request.get_json(silent=True)
    )

    if error:
        return jsonify({"error": error}), 400

    project = Project(
        user_id=current_user.id,
        **values
    )

    db.session.add(project)
    db.session.commit()

    return jsonify({
        "project": serialize_project(project)
    }), 201


@projects_bp.get("/<int:project_id>")
@login_required
def get_project(project_id):
    project = find_owned_project(project_id)

    if project is None:
        return jsonify({
            "error": "Project not found."
        }), 404

    return jsonify({
        "project": serialize_project(project)
    }), 200


@projects_bp.patch("/<int:project_id>")
@login_required
def update_project(project_id):
    project = find_owned_project(project_id)

    if project is None:
        return jsonify({
            "error": "Project not found."
        }), 404

    values, error = validate_project(
        request.get_json(silent=True),
        partial=True
    )

    if error:
        return jsonify({"error": error}), 400

    for field, value in values.items():
        setattr(project, field, value)

    db.session.commit()

    return jsonify({
        "project": serialize_project(project)
    }), 200


@projects_bp.delete("/<int:project_id>")
@login_required
def delete_project(project_id):
    project = find_owned_project(project_id)

    if project is None:
        return jsonify({
            "error": "Project not found."
        }), 404

    db.session.delete(project)
    db.session.commit()

    return "", 204
