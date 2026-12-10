from flask import Blueprint, jsonify, current_app
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from ..extensions import db

health_bp = Blueprint("health", __name__)


@health_bp.get("/health")
def health_check():
    try:
        db.session.execute(text("SELECT 1"))

        return jsonify({
            "application": "CodeCommons",
            "status": "healthy",
            "database": "connected"
        }), 200

    except SQLAlchemyError:
        current_app.logger.warning("Database health check failed.")

        return jsonify({
            "application": "CodeCommons",
            "status": "unhealthy",
            "database": "unavailable"
        }), 503
