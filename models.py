from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("length(trim(nickname)) > 0", name="ck_users_nickname_not_blank"),
        CheckConstraint("length(nickname) <= 50", name="ck_users_nickname_max_length"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    nickname: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(256), nullable=False)
    total_games: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    wins: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    losses: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=datetime.utcnow, server_default=func.current_timestamp()
    )

    matches: Mapped[list["MatchHistory"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class MatchHistory(Base):
    __tablename__ = "match_history"
    __table_args__ = (
        CheckConstraint("result IN ('win', 'loss', 'draw')", name="ck_match_result"),
        CheckConstraint("moves_count >= 0", name="ck_match_moves_nonnegative"),
        Index("ix_match_history_user_played_at", "user_id", "played_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    game_name: Mapped[str] = mapped_column(
        String(100), nullable=False, default="Крестики-нолики", server_default="Крестики-нолики"
    )
    result: Mapped[str] = mapped_column(String(10), nullable=False)
    moves_count: Mapped[int] = mapped_column(Integer, nullable=False)
    skips_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    played_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=datetime.utcnow, server_default=func.current_timestamp()
    )

    user: Mapped[User] = relationship(back_populates="matches")
