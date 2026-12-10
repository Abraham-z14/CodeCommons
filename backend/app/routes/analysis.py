from flask import Blueprint, jsonify, request
from flask_login import login_required

from ..services.analyzer import (
    analyze_python,
    MAX_CODE_LENGTH,
)


analysis_bp = Blueprint("analysis", __name__)


@analysis_bp.post("/analysis")
@login_required
def analyze_code():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "A JSON object is required."
        }), 400

    code = data.get("code")

    if not isinstance(code, str):
        return jsonify({
            "error": "Code must be a string."
        }), 400

    if data.get("language", "python") != "python":
        return jsonify({
            "error": "Only Python analysis is currently supported."
        }), 400

    if len(code) > MAX_CODE_LENGTH:
        return jsonify({
            "error": "Code exceeds the analysis character limit."
        }), 400

    if chr(0) in code:
        return jsonify({
            "error": "Code contains an invalid null character."
        }), 400

    try:
        code.encode("utf-8")

        result = analyze_python(
            code.replace("\r\n", "\n").replace("\r", "\n")
        )

    except UnicodeError:
        return jsonify({
            "error": "Invalid source code encoding."
        }), 400

    except (RecursionError, OverflowError):
        return jsonify({
            "error": "Code is too complex to analyze."
        }), 400

    return jsonify(result), 200
