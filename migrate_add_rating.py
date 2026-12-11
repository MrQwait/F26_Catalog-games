"""Добавляет rating в существующую SQLite-БД без потери старых данных."""

import sqlite3
from pathlib import Path


DB_PATH = Path(__file__).resolve().parent / "database.db"


def migrate(db_path: Path = DB_PATH) -> None:
    connection = sqlite3.connect(db_path)
    try:
        columns = {
            row[1] for row in connection.execute("PRAGMA table_info(users)").fetchall()
        }
        if "rating" not in columns:
            connection.execute(
                "ALTER TABLE users ADD COLUMN rating INTEGER NOT NULL DEFAULT 1000"
            )
        connection.execute("UPDATE users SET rating = 1000 WHERE rating IS NULL")
        connection.commit()
    finally:
        connection.close()
    print(f"Миграция применена: {db_path}")


if __name__ == "__main__":
    migrate()
