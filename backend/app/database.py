"""Database management for CALORIQ (SQLite locally, PostgreSQL in production).

Database selection order:
1. If DATABASE_URL is set (e.g. Render/Neon/Supabase PostgreSQL), connects via psycopg.
2. Otherwise uses SQLite at CALORIQ_DB_PATH (or backend/caloriq.db by default).

Production safety:
- If RENDER is set and DATABASE_URL is missing, logs a prominent warning (or raises
  when REQUIRE_POSTGRES=true) so ephemeral SQLite is never used unknowingly.
"""

from __future__ import annotations

import logging
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator, Sequence

logger = logging.getLogger("caloriq.db")

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "caloriq.db"

POSTGRES_DDL_STATEMENTS: tuple[str, ...] = (
    """
    CREATE TABLE IF NOT EXISTS user_profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        name TEXT NOT NULL DEFAULT 'Athlete',
        age INTEGER NOT NULL,
        sex TEXT NOT NULL CHECK (sex IN ('male', 'female')),
        height_cm DOUBLE PRECISION NOT NULL,
        weight_kg DOUBLE PRECISION NOT NULL,
        target_weight_kg DOUBLE PRECISION NOT NULL,
        weekly_exercise_calories DOUBLE PRECISION NOT NULL DEFAULT 0,
        activity_level TEXT NOT NULL CHECK (
            activity_level IN (
                'sedentary',
                'lightly_active',
                'moderately_active',
                'very_active',
                'extremely_active'
            )
        ),
        selected_goal TEXT NOT NULL DEFAULT 'fat_loss' CHECK (
            selected_goal IN ('fat_loss', 'maintenance', 'muscle_gain')
        ),
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS user_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        unit_system TEXT NOT NULL DEFAULT 'metric' CHECK (unit_system IN ('metric', 'imperial')),
        deficit_pct DOUBLE PRECISION NOT NULL DEFAULT 17.5,
        surplus_pct DOUBLE PRECISION NOT NULL DEFAULT 7.5,
        macro_mode TEXT NOT NULL DEFAULT 'weight_based' CHECK (macro_mode IN ('weight_based', 'percentage')),
        protein_g_per_kg DOUBLE PRECISION,
        fat_pct DOUBLE PRECISION,
        protein_ratio_pct DOUBLE PRECISION NOT NULL DEFAULT 30.0,
        carbs_ratio_pct DOUBLE PRECISION NOT NULL DEFAULT 40.0,
        fat_ratio_pct DOUBLE PRECISION NOT NULL DEFAULT 30.0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS weight_logs (
        id SERIAL PRIMARY KEY,
        logged_date TEXT NOT NULL,
        weight_kg DOUBLE PRECISION NOT NULL,
        note TEXT DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_weight_logs_date ON weight_logs(logged_date)",
    """
    CREATE TABLE IF NOT EXISTS food_logs (
        id SERIAL PRIMARY KEY,
        logged_date TEXT NOT NULL,
        meal_type TEXT NOT NULL DEFAULT 'snack' CHECK (
            meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')
        ),
        food_name TEXT NOT NULL,
        serving_size TEXT NOT NULL,
        calories DOUBLE PRECISION NOT NULL,
        protein_g DOUBLE PRECISION NOT NULL DEFAULT 0,
        carbs_g DOUBLE PRECISION NOT NULL DEFAULT 0,
        fat_g DOUBLE PRECISION NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_food_logs_date ON food_logs(logged_date)",
    "INSERT INTO user_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING",
)


def get_database_url() -> str | None:
    raw = os.environ.get("DATABASE_URL", "").strip()
    if not raw:
        return None
    if raw.startswith("postgres://"):
        raw = "postgresql://" + raw[len("postgres://") :]
    return raw


def is_postgres() -> bool:
    url = get_database_url()
    return bool(url and url.startswith("postgresql://"))


def get_db_path() -> Path:
    env_path = os.environ.get("CALORIQ_DB_PATH", "").strip()
    return Path(env_path) if env_path else DEFAULT_DB_PATH


def get_db_backend_name() -> str:
    return "postgresql" if is_postgres() else "sqlite"


def is_ephemeral_sqlite_warning() -> bool:
    """True when running in Render cloud environment without PostgreSQL or custom persistent disk."""
    on_render = os.environ.get("RENDER", "").lower() == "true"
    has_custom_disk = bool(os.environ.get("CALORIQ_DB_PATH", "").strip())
    return on_render and not is_postgres() and not has_custom_disk


class _CompatCursor:
    """Normalizes cursor interface and lastrowid across SQLite and PostgreSQL."""

    def __init__(self, cursor: Any, lastrowid: int | None = None):
        self._cursor = cursor
        self._lastrowid = lastrowid

    @property
    def lastrowid(self) -> int | None:
        if self._lastrowid is not None:
            return self._lastrowid
        return getattr(self._cursor, "lastrowid", None)

    def fetchone(self) -> Any:
        return self._cursor.fetchone()

    def fetchall(self) -> list[Any]:
        return self._cursor.fetchall()


class _PostgresConnectionAdapter:
    """Thin adapter so existing parameterized SQLite queries work safely on PostgreSQL."""

    def __init__(self, conn: Any):
        self._conn = conn

    @staticmethod
    def _translate_sql(sql: str) -> str:
        is_or_ignore = "INSERT OR IGNORE INTO" in sql.upper()
        translated = sql.replace("datetime('now')", "CURRENT_TIMESTAMP")
        translated = translated.replace("INSERT OR IGNORE INTO", "INSERT INTO")
        translated = translated.replace("?", "%s")
        if is_or_ignore and "ON CONFLICT" not in translated.upper():
            translated = translated.rstrip().rstrip(";") + " ON CONFLICT DO NOTHING"
        return translated

    def execute(self, sql: str, params: Sequence[Any] = ()) -> _CompatCursor:
        translated = self._translate_sql(sql)
        stripped = translated.lstrip().upper()
        needs_returning = (
            stripped.startswith("INSERT INTO")
            and "RETURNING " not in stripped
            and "ON CONFLICT DO NOTHING" not in stripped
            and "INTO USER_SETTINGS" not in stripped
            and "INTO USER_PROFILE" not in stripped
        )
        if needs_returning:
            translated = translated.rstrip().rstrip(";") + " RETURNING id"

        cur = self._conn.cursor()
        cur.execute(translated, params)
        last_id = None
        if needs_returning:
            row = cur.fetchone()
            if row is not None:
                last_id = row["id"] if isinstance(row, dict) else row[0]
        return _CompatCursor(cur, lastrowid=last_id)

    def executemany(self, sql: str, seq_of_params: Sequence[Sequence[Any]]) -> _CompatCursor:
        translated = self._translate_sql(sql)
        cur = self._conn.cursor()
        cur.executemany(translated, seq_of_params)
        return _CompatCursor(cur)


@contextmanager
def get_connection() -> Iterator[Any]:
    if is_postgres():
        import psycopg
        from psycopg.rows import dict_row

        url = get_database_url()
        assert url is not None
        conn = psycopg.connect(url, row_factory=dict_row)
        try:
            yield _PostgresConnectionAdapter(conn)
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
    else:
        db_path = get_db_path()
        db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(db_path))
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA journal_mode = WAL;")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()


def init_db() -> None:
    """Create tables if they do not exist on either PostgreSQL or SQLite."""
    require_pg = os.environ.get("REQUIRE_POSTGRES", "false").lower() == "true"
    if require_pg and not is_postgres():
        raise RuntimeError(
            "REQUIRE_POSTGRES=true is set, but DATABASE_URL is missing or not a valid postgresql:// URL."
        )

    if is_postgres():
        import psycopg

        url = get_database_url()
        assert url is not None
        logger.info("Initializing PostgreSQL database schema (%d statements).", len(POSTGRES_DDL_STATEMENTS))
        with psycopg.connect(url) as conn:
            with conn.cursor() as cur:
                # Execute each DDL statement individually for broad psycopg/pooler compatibility
                for stmt in POSTGRES_DDL_STATEMENTS:
                    cur.execute(stmt)
            conn.commit()
        return

    if is_ephemeral_sqlite_warning():
        logger.warning(
            "RUNNING WITH EPHEMERAL SQLITE ON RENDER: DATABASE_URL is not configured. "
            "User data will be lost on redeploy or restart. Attach Render PostgreSQL "
            "and set DATABASE_URL (or mount a persistent disk and set CALORIQ_DB_PATH)."
        )

    logger.info("Initializing SQLite database at %s", get_db_path())
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS user_profile (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                name TEXT NOT NULL DEFAULT 'Athlete',
                age INTEGER NOT NULL,
                sex TEXT NOT NULL CHECK (sex IN ('male', 'female')),
                height_cm REAL NOT NULL,
                weight_kg REAL NOT NULL,
                target_weight_kg REAL NOT NULL,
                weekly_exercise_calories REAL NOT NULL DEFAULT 0,
                activity_level TEXT NOT NULL CHECK (
                    activity_level IN (
                        'sedentary',
                        'lightly_active',
                        'moderately_active',
                        'very_active',
                        'extremely_active'
                    )
                ),
                selected_goal TEXT NOT NULL DEFAULT 'fat_loss' CHECK (
                    selected_goal IN ('fat_loss', 'maintenance', 'muscle_gain')
                ),
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS user_settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                unit_system TEXT NOT NULL DEFAULT 'metric' CHECK (unit_system IN ('metric', 'imperial')),
                deficit_pct REAL NOT NULL DEFAULT 17.5,
                surplus_pct REAL NOT NULL DEFAULT 7.5,
                macro_mode TEXT NOT NULL DEFAULT 'weight_based' CHECK (macro_mode IN ('weight_based', 'percentage')),
                protein_g_per_kg REAL,
                fat_pct REAL,
                protein_ratio_pct REAL NOT NULL DEFAULT 30.0,
                carbs_ratio_pct REAL NOT NULL DEFAULT 40.0,
                fat_ratio_pct REAL NOT NULL DEFAULT 30.0,
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS weight_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                logged_date TEXT NOT NULL,
                weight_kg REAL NOT NULL,
                note TEXT DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE INDEX IF NOT EXISTS idx_weight_logs_date ON weight_logs(logged_date);

            CREATE TABLE IF NOT EXISTS food_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                logged_date TEXT NOT NULL,
                meal_type TEXT NOT NULL DEFAULT 'snack' CHECK (
                    meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')
                ),
                food_name TEXT NOT NULL,
                serving_size TEXT NOT NULL,
                calories REAL NOT NULL,
                protein_g REAL NOT NULL DEFAULT 0,
                carbs_g REAL NOT NULL DEFAULT 0,
                fat_g REAL NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE INDEX IF NOT EXISTS idx_food_logs_date ON food_logs(logged_date);
            """
        )

        conn.execute(
            """
            INSERT OR IGNORE INTO user_settings (id) VALUES (1);
            """
        )
