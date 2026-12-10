from ..extensions import db


class CodeSnippet(db.Model):
    __tablename__ = "code_snippets"

    id = db.Column(db.Integer, primary_key=True)

    project_id = db.Column(
        db.Integer,
        db.ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    title = db.Column(db.String(120), nullable=False)
    language = db.Column(
        db.String(40),
        nullable=False,
        default="python"
    )

    code = db.Column(db.Text, nullable=False, default="")

    created_at = db.Column(
        db.DateTime(timezone=True),
        server_default=db.func.now(),
        nullable=False
    )

    updated_at = db.Column(
        db.DateTime(timezone=True),
        server_default=db.func.now(),
        onupdate=db.func.now(),
        nullable=False
    )

    project = db.relationship(
        "Project",
        back_populates="snippets"
    )
