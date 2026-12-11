"""Добавляет счётчик пропусков в историю матчей без потери данных."""

import sqlite3
from pathlib import Path


DB_PATH = Path(__file__).resolve().parent / "database.db"


def migrate(db_path: Path = DB_PATH) -> None:
    connection = sqlite3.connect(db_path)
    try:
        columns = {
            row[1] for row in connection.execute("PRAGMA table_info(match_history)").fetchall()
        }
        if "skips_count" not in columns:
            connection.execute(
                "ALTER TABLE match_history ADD COLUMN skips_count INTEGER NOT NULL DEFAULT 0"
            )
        connection.commit()
    finally:
        connection.close()
    print(f"Миграция игровых полей применена: {db_path}")


if __name__ == "__main__":
    migrate()
