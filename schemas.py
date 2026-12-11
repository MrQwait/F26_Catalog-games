from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class UserCreate(BaseModel):
    nickname: str = Field(..., max_length=50)
    password: str = Field(..., min_length=6, max_length=128)
    password_confirmation: str = Field(..., min_length=6, max_length=128)

    @field_validator("nickname")
    @classmethod
    def nickname_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("nickname не может быть пустым")
        return value

    @field_validator("password_confirmation")
    @classmethod
    def passwords_must_match(cls, value: str, info) -> str:
        if "password" in info.data and value != info.data["password"]:
            raise ValueError("Пароли не совпадают")
        return value


class UserLogin(BaseModel):
    nickname: str = Field(..., max_length=50)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("nickname")
    @classmethod
    def login_nickname_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Введите nickname")
        return value


class UserUpdate(BaseModel):
    nickname: str = Field(..., max_length=50)

    @field_validator("nickname")
    @classmethod
    def update_nickname_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("nickname не может быть пустым")
        return value


class MatchFinish(BaseModel):
    user_id: int = Field(..., gt=0)
    game_name: str = Field(default="Крестики-нолики", min_length=1, max_length=100)
    result: Literal["win", "loss", "draw"]
    moves_count: int = Field(..., ge=0)
    skips_count: int = Field(default=0, ge=0)
    # Учебный флаг позволяет воспроизвести ошибку между двумя изменениями.
    simulate_failure: bool = False

    @field_validator("game_name")
    @classmethod
    def game_name_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("game_name не может быть пустым")
        return value


class MatchRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    game_name: str
    result: str
    moves_count: int
    skips_count: int
    played_at: datetime


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nickname: str
    total_games: int
    wins: int
    losses: int
    created_at: datetime


class GameStats(BaseModel):
    game_name: str
    total_games: int
    wins: int
    losses: int
    draws: int


class AchievementRead(BaseModel):
    id: str
    icon: str
    title: str
    description: str
    completed: bool


class UserProfileRead(UserRead):
    game_stats: list[GameStats] = Field(default_factory=list)
    achievements: list[AchievementRead] = Field(default_factory=list)
    achievements_completed: int = 0
    achievements_total: int = 0


class MatchFinishResponse(BaseModel):
    message: str
    match: MatchRead
    user: UserRead
