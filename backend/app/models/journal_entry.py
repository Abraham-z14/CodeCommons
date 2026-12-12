from ..extensions import db


class JournalEntry(db.Model):
    __tablename__ = "journal_entries"

    __table_args__ = (
        db.CheckConstraint(
            "category IN ('reflection', 'breakthrough', "
            "'question', 'mistake', 'goal', 'note')",
            name="ck_journal_entry_category"
        ),
    )

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    title = db.Column(
        db.String(120),
        nullable=False
    )

    category = db.Column(
        db.String(20),
        nullable=False,
        default="reflection"
    )

    content = db.Column(
        db.Text,
        nullable=False
    )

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

    user = db.relationship(
        "User",
        back_populates="journal_entries"
    )
