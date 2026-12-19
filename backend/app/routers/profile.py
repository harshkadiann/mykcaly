"""Profile CRUD and computed intelligence summary router."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, HTTPException

from ..calculations import calculate_full_summary
from ..database import get_connection
from ..schemas import ProfileInput

router = APIRouter(prefix="/api/profile", tags=["profile"])


def fetch_profile_row(conn):
    return conn.execute("SELECT * FROM user_profile WHERE id = 1").fetchone()


def fetch_settings_row(conn):
    row = conn.execute("SELECT * FROM user_settings WHERE id = 1").fetchone()
    if row is None:
        conn.execute("INSERT OR IGNORE INTO user_settings (id) VALUES (1)")
        row = conn.execute("SELECT * FROM user_settings WHERE id = 1").fetchone()
    return row


def compute_summary_from_rows(profile_row, settings_row) -> dict:
    return calculate_full_summary(
        age=int(profile_row["age"]),
        sex=profile_row["sex"],
        height_cm=float(profile_row["height_cm"]),
        weight_kg=float(profile_row["weight_kg"]),
        target_weight_kg=float(profile_row["target_weight_kg"]),
        weekly_exercise_calories=float(profile_row["weekly_exercise_calories"]),
        activity_level=profile_row["activity_level"],
        selected_goal=profile_row["selected_goal"],
        deficit_pct=float(settings_row["deficit_pct"]),
        surplus_pct=float(settings_row["surplus_pct"]),
        macro_mode=settings_row["macro_mode"],
        protein_g_per_kg=(
            float(settings_row["protein_g_per_kg"])
            if settings_row["protein_g_per_kg"] is not None
            else None
        ),
        fat_pct=(
            float(settings_row["fat_pct"])
            if settings_row["fat_pct"] is not None
            else None
        ),
        protein_ratio_pct=float(settings_row["protein_ratio_pct"]),
        carbs_ratio_pct=float(settings_row["carbs_ratio_pct"]),
        fat_ratio_pct=float(settings_row["fat_ratio_pct"]),
    )


@router.get("")
def get_profile():
    with get_connection() as conn:
        profile = fetch_profile_row(conn)
        settings = fetch_settings_row(conn)
        if not profile:
            return {
                "exists": False,
                "profile": None,
                "settings": dict(settings),
                "summary": None,
            }
        return {
            "exists": True,
            "profile": dict(profile),
            "settings": dict(settings),
            "summary": compute_summary_from_rows(profile, settings),
        }


@router.put("")
def upsert_profile(payload: ProfileInput):
    with get_connection() as conn:
        existing = fetch_profile_row(conn)
        if existing:
            prev_weight = float(existing["weight_kg"])
            conn.execute(
                """
                UPDATE user_profile
                SET name = ?,
                    age = ?,
                    sex = ?,
                    height_cm = ?,
                    weight_kg = ?,
                    target_weight_kg = ?,
                    weekly_exercise_calories = ?,
                    activity_level = ?,
                    selected_goal = ?,
                    updated_at = datetime('now')
                WHERE id = 1
                """,
                (
                    payload.name,
                    payload.age,
                    payload.sex,
                    round(payload.height_cm, 2),
                    round(payload.weight_kg, 2),
                    round(payload.target_weight_kg, 2),
                    round(payload.weekly_exercise_calories, 1),
                    payload.activity_level,
                    payload.selected_goal,
                ),
            )
            # Automatically log weight change if user updated their weight meaningfully
            if abs(prev_weight - payload.weight_kg) >= 0.05:
                today_str = date.today().isoformat()
                same_day = conn.execute(
                    "SELECT id FROM weight_logs WHERE logged_date = ? ORDER BY id DESC LIMIT 1",
                    (today_str,),
                ).fetchone()
                if same_day:
                    conn.execute(
                        "UPDATE weight_logs SET weight_kg = ?, note = ? WHERE id = ?",
                        (round(payload.weight_kg, 2), "Updated via profile", same_day["id"]),
                    )
                else:
                    conn.execute(
                        "INSERT INTO weight_logs (logged_date, weight_kg, note) VALUES (?, ?, ?)",
                        (today_str, round(payload.weight_kg, 2), "Updated via profile"),
                    )
        else:
            conn.execute(
                """
                INSERT INTO user_profile (
                    id, name, age, sex, height_cm, weight_kg,
                    target_weight_kg, weekly_exercise_calories, activity_level, selected_goal
                ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.name,
                    payload.age,
                    payload.sex,
                    round(payload.height_cm, 2),
                    round(payload.weight_kg, 2),
                    round(payload.target_weight_kg, 2),
                    round(payload.weekly_exercise_calories, 1),
                    payload.activity_level,
                    payload.selected_goal,
                ),
            )
            # Create baseline weight log entry on onboarding
            conn.execute(
                "INSERT INTO weight_logs (logged_date, weight_kg, note) VALUES (?, ?, ?)",
                (date.today().isoformat(), round(payload.weight_kg, 2), "Initial onboarding weight"),
            )

        profile = fetch_profile_row(conn)
        settings = fetch_settings_row(conn)
        return {
            "exists": True,
            "profile": dict(profile),
            "settings": dict(settings),
            "summary": compute_summary_from_rows(profile, settings),
        }


@router.patch("/goal")
def update_selected_goal(body: dict):
    goal = body.get("selected_goal")
    if goal not in ("fat_loss", "maintenance", "muscle_gain"):
        raise HTTPException(status_code=400, detail="Invalid goal. Choose fat_loss, maintenance, or muscle_gain.")
    with get_connection() as conn:
        profile = fetch_profile_row(conn)
        if not profile:
            raise HTTPException(status_code=404, detail="Profile not found. Complete onboarding first.")
        conn.execute(
            "UPDATE user_profile SET selected_goal = ?, updated_at = datetime('now') WHERE id = 1",
            (goal,),
        )
        profile = fetch_profile_row(conn)
        settings = fetch_settings_row(conn)
        return {
            "exists": True,
            "profile": dict(profile),
            "settings": dict(settings),
            "summary": compute_summary_from_rows(profile, settings),
        }
