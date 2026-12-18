from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from ..extensions import db
from ..services.pagination import paginated_response
from ..models import PracticeAttempt

from ..services.practice import (
    EXERCISES,
    MAX_PRACTICE_LENGTH,
    XP_PER_COMPLETION,
    get_exercise,
    public_exercise,
    grade_exercise,
)


practice_bp = Blueprint("practice", __name__)


def exercise_progress(user_id, exercise_id):
    filters = (
        PracticeAttempt.user_id == user_id,
        PracticeAttempt.exercise_id == exercise_id,
    )

    count, best = db.session.execute(
        db.select(
            db.func.count(PracticeAttempt.id),
            db.func.max(PracticeAttempt.score),
        ).where(*filters)
    ).one()

    latest = db.session.scalar(
        db.select(PracticeAttempt.score)
        .where(*filters)
        .order_by(PracticeAttempt.id.desc())
        .limit(1)
    )

    assisted_completions, independent_completions = (
        db.session.execute(
            db.select(
                db.func.count(PracticeAttempt.id).filter(
                    PracticeAttempt.used_hint.is_(True)
                ),
                db.func.count(PracticeAttempt.id).filter(
                    PracticeAttempt.used_hint.is_(False)
                ),
            ).where(
                *filters,
                PracticeAttempt.score == 100
            )
        ).one()
    )

    completed = best == 100

    return {
        "attempts": count,
        "best_score": best,
        "latest_score": latest,
        "completed": completed,
        "assisted_completions": assisted_completions,
        "independent_completions": independent_completions,
        "xp": XP_PER_COMPLETION if completed else 0,
    }


@practice_bp.get("/practice")
@login_required
def list_exercises():
    exercises = []

    for exercise in EXERCISES:
        progress = exercise_progress(
            current_user.id,
            exercise["id"]
        )

        exercises.append({
            **public_exercise(exercise),
            "progress": progress,
        })

    return jsonify({
        "exercises": exercises,
        "summary": {
            "total_exercises": len(exercises),
            "completed": sum(
                item["progress"]["completed"]
                for item in exercises
            ),
            "attempts": sum(
                item["progress"]["attempts"]
                for item in exercises
            ),
            "xp": sum(
                item["progress"]["xp"]
                for item in exercises
            ),
        },
    }), 200


@practice_bp.post("/practice/<exercise_id>/attempts")
@login_required
def submit_attempt(exercise_id):
    exercise = get_exercise(exercise_id)

    if exercise is None:
        return jsonify({
            "error": "Exercise not found."
        }), 404

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "A JSON object is required."
        }), 400

    code = data.get("code")
    used_hint = data.get("used_hint", False)

    if (
        not isinstance(code, str)
        or not code.strip()
        or len(code) > MAX_PRACTICE_LENGTH
        or chr(0) in code
    ):
        return jsonify({
            "error": "Enter valid code within the character limit."
        }), 400

    if not isinstance(used_hint, bool):
        return jsonify({
            "error": "Invalid hint usage value."
        }), 400

    try:
        code.encode("utf-8")
        result = grade_exercise(exercise, code)

    except (UnicodeError, RecursionError, OverflowError):
        return jsonify({
            "error": "Unable to analyze this submission."
        }), 400

    attempt = PracticeAttempt(
        user_id=current_user.id,
        exercise_id=exercise_id,
        score=result["score"],
        used_hint=used_hint,
    )

    db.session.add(attempt)
    db.session.commit()

    return jsonify({
        "result": result,
        "progress": exercise_progress(
            current_user.id,
            exercise_id
        ),
    }), 201


@practice_bp.get("/practice/history")
@login_required
def practice_history():
    statement = (
        db.select(PracticeAttempt)
        .where(
            PracticeAttempt.user_id == current_user.id
        )
        .order_by(PracticeAttempt.id.desc())
    )

    return paginated_response(
        statement,
        "attempts",
        lambda attempt: {
            "id": attempt.id,
            "exercise_id": attempt.exercise_id,
            "score": attempt.score,
            "used_hint": attempt.used_hint,
            "created_at": attempt.created_at.isoformat(),
        },
        default_per_page=30,
        reverse=True
    )
