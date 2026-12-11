from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from database import Base, engine, get_db
from auth import hash_password, verify_password
from models import MatchHistory, User
from schemas import (
    GameStats,
    MatchFinish,
    MatchFinishResponse,
    MatchRead,
    UserCreate,
    UserLogin,
    UserProfileRead,
    UserRead,
    UserUpdate,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    # Добавляем новое поле в уже созданную учебную БД без удаления аккаунтов.
    if "match_history" in inspect(engine).get_table_names():
        columns = {column["name"] for column in inspect(engine).get_columns("match_history")}
        if "skips_count" not in columns:
            with engine.begin() as connection:
                connection.execute(
                    text("ALTER TABLE match_history ADD COLUMN skips_count INTEGER NOT NULL DEFAULT 0")
                )
    yield


app = FastAPI(title="Каталог игр API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=400,
        content={
            "detail": "Некорректные данные",
            "errors": [{"loc": error["loc"], "msg": error["msg"]} for error in exc.errors()],
        },
    )


def get_user_or_404(db: Session, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    return user


def require_owner(current_user_id: int, user_id: int) -> None:
    if current_user_id != user_id:
        raise HTTPException(status_code=403, detail="Нет доступа к данным другого пользователя")


def make_user(payload: UserCreate) -> User:
    return User(nickname=payload.nickname, password_hash=hash_password(payload.password))


def profile_with_stats(db: Session, user: User) -> dict:
    stats = {
        "Крестики-нолики": {"total_games": 0, "wins": 0, "losses": 0, "draws": 0},
        "Terra Dice": {"total_games": 0, "wins": 0, "losses": 0, "draws": 0},
    }
    matches = db.query(MatchHistory).filter(MatchHistory.user_id == user.id).all()
    for match in matches:
        game = stats.setdefault(
            match.game_name,
            {"total_games": 0, "wins": 0, "losses": 0, "draws": 0},
        )
        game["total_games"] += 1
        if match.result == "win":
            game["wins"] += 1
        elif match.result == "loss":
            game["losses"] += 1
        else:
            game["draws"] += 1
    total_games = user.total_games
    tic = stats["Крестики-нолики"]
    terra = stats["Terra Dice"]
    achievement_rules = [
        ("first-tic-win", "🎯", "Первая победа", "Победить в Крестики-нолики 1 раз", tic["wins"] >= 1),
        ("five-tic-wins", "🔥", "Серия X", "Победить в Крестики-нолики 5 раз", tic["wins"] >= 5),
        ("ten-tic-wins", "🏆", "Мастер X", "Победить в Крестики-нолики 10 раз", tic["wins"] >= 10),
        ("first-terra-win", "🌍", "Покоритель Terra", "Победить в Terra Dice 1 раз", terra["wins"] >= 1),
        ("five-terra-wins", "🧱", "Строитель", "Победить в Terra Dice 5 раз", terra["wins"] >= 5),
        ("ten-terra-wins", "👑", "Повелитель Terra", "Победить в Terra Dice 10 раз", terra["wins"] >= 10),
        ("five-games", "🎮", "Начало пути", "Сыграть 5 матчей", total_games >= 5),
        ("ten-games", "⭐", "Игрок со стажем", "Сыграть 10 матчей", total_games >= 10),
        ("five-tic-games", "❌", "Любитель крестиков", "Сыграть 5 партий в Крестики-нолики", tic["total_games"] >= 5),
        ("five-terra-games", "🗺️", "Землемер", "Сыграть 5 партий в Terra Dice", terra["total_games"] >= 5),
    ]
    achievements = [
        {"id": item[0], "icon": item[1], "title": item[2], "description": item[3], "completed": item[4]}
        for item in achievement_rules
    ]
    return {
        "id": user.id,
        "nickname": user.nickname,
        "total_games": user.total_games,
        "wins": user.wins,
        "losses": user.losses,
        "created_at": user.created_at,
        "game_stats": [
            {"game_name": game_name, **values} for game_name, values in stats.items()
        ],
        "achievements": achievements,
        "achievements_completed": sum(item["completed"] for item in achievements),
        "achievements_total": len(achievements),
    }


@app.post("/api/users", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def create_user(payload: UserCreate, db: Session = Depends(get_db)):
    user = make_user(payload)
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Такой nickname уже существует")
    return user


@app.post("/api/auth/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)):
    return create_user(payload, db)


@app.post("/api/auth/login", response_model=UserRead)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.nickname == payload.nickname).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Неверный nickname или пароль")
    return user


@app.get("/api/users/{user_id}", response_model=UserProfileRead)
def get_user(user_id: int, db: Session = Depends(get_db)):
    return profile_with_stats(db, get_user_or_404(db, user_id))


@app.get("/api/users/{user_id}/stats", response_model=list[GameStats])
def get_user_stats(user_id: int, db: Session = Depends(get_db)):
    return profile_with_stats(db, get_user_or_404(db, user_id))["game_stats"]


@app.put("/api/users/{user_id}", response_model=UserRead)
def update_user(
    user_id: int,
    payload: UserUpdate,
    current_user_id: int = Query(..., gt=0),
    db: Session = Depends(get_db),
):
    require_owner(current_user_id, user_id)
    user = get_user_or_404(db, user_id)
    user.nickname = payload.nickname
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Такой nickname уже существует")
    return user


@app.delete("/api/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    current_user_id: int = Query(..., gt=0),
    db: Session = Depends(get_db),
):
    require_owner(current_user_id, user_id)
    user = get_user_or_404(db, user_id)
    db.delete(user)
    db.commit()


@app.get("/api/users/{user_id}/history", response_model=list[MatchRead])
def get_history(user_id: int, db: Session = Depends(get_db)):
    get_user_or_404(db, user_id)
    return (
        db.query(MatchHistory)
        .filter(MatchHistory.user_id == user_id)
        .order_by(MatchHistory.played_at.desc(), MatchHistory.id.desc())
        .all()
    )


@app.delete("/api/matches/{match_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_match(
    match_id: int,
    current_user_id: int = Query(..., gt=0),
    db: Session = Depends(get_db),
):
    with db.begin():
        match = db.get(MatchHistory, match_id)
        if match is None:
            raise HTTPException(status_code=404, detail="Запись матча не найдена")
        require_owner(current_user_id, match.user_id)
        values = {"total_games": User.total_games - 1}
        if match.result == "win":
            values["wins"] = User.wins - 1
        elif match.result == "loss":
            values["losses"] = User.losses - 1
        db.execute(update(User).where(User.id == match.user_id).values(**values))
        db.delete(match)


@app.post("/api/matches/finish", response_model=MatchFinishResponse, status_code=201)
def finish_match(
    payload: MatchFinish,
    current_user_id: int = Query(..., gt=0),
    db: Session = Depends(get_db),
):
    require_owner(current_user_id, payload.user_id)
    try:
        with db.begin():
            user = db.get(User, payload.user_id)
            if user is None:
                raise HTTPException(status_code=404, detail="Пользователь не найден")

            match = MatchHistory(
                user_id=user.id,
                game_name=payload.game_name,
                result=payload.result,
                moves_count=payload.moves_count,
                skips_count=payload.skips_count,
            )
            db.add(match)
            db.flush()

            if payload.simulate_failure:
                raise ValueError("Искусственная ошибка для проверки отката")

            values = {"total_games": User.total_games + 1}
            if payload.result == "win":
                values["wins"] = User.wins + 1
            elif payload.result == "loss":
                values["losses"] = User.losses + 1
            db.execute(update(User).where(User.id == user.id).values(**values))
            db.flush()
            db.refresh(match)
            db.refresh(user)
    except HTTPException:
        raise
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        db.rollback()
        raise HTTPException(status_code=400, detail="Не удалось завершить матч")

    return MatchFinishResponse(message="Матч завершён", match=match, user=user)
