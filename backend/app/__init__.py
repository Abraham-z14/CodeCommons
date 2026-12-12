import os
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask

from .extensions import db, migrate, login_manager, csrf


def create_app(test_config=None):
    load_dotenv(Path(__file__).resolve().parent.parent / ".env")

    app = Flask(__name__)

    app.config.from_mapping(
        SECRET_KEY=os.getenv("SECRET_KEY"),
        SQLALCHEMY_DATABASE_URI=os.getenv("DATABASE_URL"),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
    )

    app.config["RECOVERY_MAIL_MODE"] = os.getenv(
        "RECOVERY_MAIL_MODE", "disabled"
    )

    if test_config is not None:
        app.config.update(test_config)

    for setting in ("SECRET_KEY", "SQLALCHEMY_DATABASE_URI"):
        if not app.config.get(setting):
            raise RuntimeError(f"Missing configuration: {setting}")

    from . import models

    db.init_app(app)
    migrate.init_app(app, db)
    login_manager.init_app(app)
    csrf.init_app(app)

    from .routes.health import health_bp

    app.register_blueprint(health_bp, url_prefix="/api")

    from .routes.auth import auth_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")

    from .routes.projects import projects_bp

    app.register_blueprint(
        projects_bp,
        url_prefix="/api/projects"
    )

    from .routes.snippets import snippets_bp

    app.register_blueprint(
        snippets_bp,
        url_prefix="/api/projects/<int:project_id>/snippets"
    )

    from .routes.recovery import recovery_bp

    app.register_blueprint(
        recovery_bp,
        url_prefix="/api/auth"
    )

    from .routes.analysis import analysis_bp

    app.register_blueprint(
        analysis_bp,
        url_prefix="/api"
    )

    from .routes.practice import practice_bp

    app.register_blueprint(
        practice_bp,
        url_prefix="/api"
    )

    from .routes.journal import journal_bp

    app.register_blueprint(
        journal_bp,
        url_prefix="/api/journal"
    )

    return app
