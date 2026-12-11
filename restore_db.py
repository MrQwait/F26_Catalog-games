"""Восстанавливает БД из указанного файла или последнего backup_*.db."""

import shutil
import sys
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent
TARGET = BASE_DIR / "database.db"


def restore(source: Path | None = None) -> Path:
    if source is None:
        backups = sorted(BASE_DIR.glob("backup_*.db"))
        if not backups:
            raise FileNotFoundError("Не найдено ни одного backup_YYYYMMDD.db")
        source = backups[-1]
    source = Path(source)
    if not source.exists():
        raise FileNotFoundError(f"Файл бэкапа не найден: {source}")
    shutil.copy2(source, TARGET)
    print(f"База восстановлена из: {source}")
    return TARGET


if __name__ == "__main__":
    restore(Path(sys.argv[1]) if len(sys.argv) > 1 else None)
