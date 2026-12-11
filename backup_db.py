"""Создаёт backup_YYYYMMDD.db рядом с database.db."""

import shutil
from datetime import datetime
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent
SOURCE = BASE_DIR / "database.db"


def backup() -> Path:
    if not SOURCE.exists():
        raise FileNotFoundError(f"База данных не найдена: {SOURCE}")
    destination = BASE_DIR / f"backup_{datetime.now():%Y%m%d}.db"
    shutil.copy2(SOURCE, destination)
    print(f"Резервная копия создана: {destination}")
    return destination


if __name__ == "__main__":
    backup()
