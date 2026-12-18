from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from ..extensions import db
from ..services.pagination import paginated_response
from ..models import JournalEntry


journal_bp = Blueprint("journal", __name__)

CATEGORIES = frozenset({
    "reflection",
    "breakthrough",
    "question",
    "mistake",
    "goal",
    "note",
})

MAX_TITLE_LENGTH = 120
MAX_CONTENT_LENGTH = 20_000


def serialize_entry(entry):
    return {
        "id": entry.id,
        "title": entry.title,
        "category": entry.category,
        "content": entry.content,
        "created_at": entry.created_at.isoformat(),
        "updated_at": entry.updated_at.isoformat(),
    }


def find_owned_entry(entry_id):
    return db.session.scalar(
        db.select(JournalEntry).where(
            JournalEntry.id == entry_id,
            JournalEntry.user_id == current_user.id
        )
    )


def valid_text(value, limit):
    if not isinstance(value, str):
        return False

    if not value.strip() or len(value) > limit:
        return False

    if "\x00" in value:
        return False

    try:
        value.encode("utf-8")
    except UnicodeError:
        return False

    return True


def validate_entry(data, partial=False):
    if not isinstance(data, dict):
        return None, "A JSON object is required."

    if set(data) - {"title", "category", "content"}:
        return None, "Unsupported journal fields."

    if partial and not data:
        return None, "At least one field is required."

    values = {}

    if not partial or "title" in data:
        title = data.get("title")

        if not valid_text(title, MAX_TITLE_LENGTH):
            return None, "Enter a title of 1-120 characters."

        values["title"] = title.strip()

    if not partial or "category" in data:
        category = data.get("category", "reflection")

        if not isinstance(category, str) or category not in CATEGORIES:
            return None, "Unsupported journal category."

        values["category"] = category

    if not partial or "content" in data:
        content = data.get("content")

        if not valid_text(content, MAX_CONTENT_LENGTH):
            return None, "Enter journal content of 1-20000 characters."

        values["content"] = content

    return values, None


@journal_bp.get("")
@login_required
def list_entries():
    category = request.args.get("category", "all")
    search = request.args.get("search", "").strip()

    if category != "all" and category not in CATEGORIES:
        return jsonify({"error": "Unsupported journal category."}), 400

    if len(search) > 200 or "\x00" in search:
        return jsonify({"error": "Invalid journal search."}), 400

    ownership = JournalEntry.user_id == current_user.id

    counts = dict(db.session.execute(
        db.select(
            JournalEntry.category,
            db.func.count(JournalEntry.id)
        )
        .where(ownership)
        .group_by(JournalEntry.category)
    ).all())

    statement = db.select(JournalEntry).where(ownership)

    if category != "all":
        statement = statement.where(
            JournalEntry.category == category
        )

    if search:
        statement = statement.where(
            (JournalEntry.title + " " + JournalEntry.content)
            .icontains(search, autoescape=True)
        )

    statement = statement.order_by(
        JournalEntry.updated_at.desc(),
        JournalEntry.id.desc()
    )

    return paginated_response(
        statement,
        "entries",
        serialize_entry,
        extra={
            "summary": {
                "total": sum(counts.values()),
                "breakthroughs": counts.get("breakthrough", 0),
                "questions": counts.get("question", 0)
            }
        }
    )


@journal_bp.post("")
@login_required
def create_entry():
    values, error = validate_entry(
        request.get_json(silent=True)
    )

    if error:
        return jsonify({"error": error}), 400

    entry = JournalEntry(
        user_id=current_user.id,
        **values
    )

    db.session.add(entry)
    db.session.commit()

    return jsonify({
        "entry": serialize_entry(entry)
    }), 201


@journal_bp.get("/<int:entry_id>")
@login_required
def get_entry(entry_id):
    entry = find_owned_entry(entry_id)

    if entry is None:
        return jsonify({
            "error": "Journal entry not found."
        }), 404

    return jsonify({
        "entry": serialize_entry(entry)
    }), 200


@journal_bp.patch("/<int:entry_id>")
@login_required
def update_entry(entry_id):
    entry = find_owned_entry(entry_id)

    if entry is None:
        return jsonify({
            "error": "Journal entry not found."
        }), 404

    values, error = validate_entry(
        request.get_json(silent=True),
        partial=True
    )

    if error:
        return jsonify({"error": error}), 400

    for field, value in values.items():
        setattr(entry, field, value)

    db.session.commit()

    return jsonify({
        "entry": serialize_entry(entry)
    }), 200


@journal_bp.delete("/<int:entry_id>")
@login_required
def delete_entry(entry_id):
    entry = find_owned_entry(entry_id)

    if entry is None:
        return jsonify({
            "error": "Journal entry not found."
        }), 404

    db.session.delete(entry)
    db.session.commit()

    return "", 204
