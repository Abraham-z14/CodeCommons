from ..extensions import db


class PracticeAttempt(db.Model):
    __tablename__ = "practice_attempts"

    id = db.Column(
        db.Integer,
        primary_key=True
    )

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    exercise_id = db.Column(
        db.String(80),
        nullable=False
    )

    score = db.Column(
        db.Integer,
        nullable=False
    )

    used_hint = db.Column(
        db.Boolean,
        nullable=False,
        default=False
    )

    created_at = db.Column(
        db.DateTime(timezone=True),
        server_default=db.func.now(),
        nullable=False
    )

    __table_args__ = (
        db.CheckConstraint(
            "score >= 0 AND score <= 100",
            name="valid_practice_score"
        ),
    )
