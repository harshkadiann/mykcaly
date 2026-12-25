"""Settings, export, sample data loader, and reset router."""

from __future__ import annotations

from fastapi import APIRouter

from ..database import get_connection
from ..schemas import SettingsUpdate
from ..seed import load_sample_history
from .profile import compute_summary_from_rows, fetch_profile_row, fetch_settings_row

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("")
def get_settings():
    with get_connection() as conn:
        return dict(fetch_settings_row(conn))


@router.put("")
def update_settings(payload: SettingsUpdate):
    with get_connection() as conn:
        current = dict(fetch_settings_row(conn))
        data = payload.model_dump(exclude_unset=True)

        for key, value in data.items():
            current[key] = value

        # Keep percentage ratios valid if percentage fields were provided
        p_r = float(current.get("protein_ratio_pct", 30.0))
        c_r = float(current.get("carbs_ratio_pct", 40.0))
        f_r = float(current.get("fat_ratio_pct", 30.0))
        if abs((p_r + c_r + f_r) - 100.0) > 0.1 and (
            "protein_ratio_pct" in data or "carbs_ratio_pct" in data or "fat_ratio_pct" in data
        ):
            total = p_r + c_r + f_r
            if total > 0:
                p_r = round((p_r / total) * 100.0, 1)
                f_r = round((f_r / total) * 100.0, 1)
                c_r = round(100.0 - p_r - f_r, 1)

        conn.execute(
            """
            UPDATE user_settings
            SET unit_system = ?,
                deficit_pct = ?,
                surplus_pct = ?,
                macro_mode = ?,
                protein_g_per_kg = ?,
                fat_pct = ?,
                protein_ratio_pct = ?,
                carbs_ratio_pct = ?,
                fat_ratio_pct = ?,
                updated_at = datetime('now')
            WHERE id = 1
            """,
            (
                current["unit_system"],
                round(float(current["deficit_pct"]), 1),
                round(float(current["surplus_pct"]), 1),
                current["macro_mode"],
                current["protein_g_per_kg"],
                current["fat_pct"],
                p_r,
                c_r,
                f_r,
            ),
        )

        settings = fetch_settings_row(conn)
        profile = fetch_profile_row(conn)
        summary = compute_summary_from_rows(profile, settings) if profile else None
        return {
            "settings": dict(settings),
            "summary": summary,
        }


@router.get("/export")
def export_all_data():
    with get_connection() as conn:
        profile = fetch_profile_row(conn)
        settings = fetch_settings_row(conn)
        weights = [dict(r) for r in conn.execute("SELECT * FROM weight_logs ORDER BY logged_date ASC").fetchall()]
        foods = [dict(r) for r in conn.execute("SELECT * FROM food_logs ORDER BY logged_date ASC, id ASC").fetchall()]
        return {
            "app": "SILYCALY",
            "profile": dict(profile) if profile else None,
            "settings": dict(settings),
            "weight_logs": weights,
            "food_logs": foods,
        }


@router.post("/sample-history")
def populate_sample_history():
    return load_sample_history()


@router.post("/reset")
def reset_all_data():
    with get_connection() as conn:
        conn.execute("DELETE FROM food_logs")
        conn.execute("DELETE FROM weight_logs")
        conn.execute("DELETE FROM user_profile")
        conn.execute(
            """
            UPDATE user_settings
            SET unit_system = 'metric',
                deficit_pct = 17.5,
                surplus_pct = 7.5,
                macro_mode = 'weight_based',
                protein_g_per_kg = NULL,
                fat_pct = NULL,
                protein_ratio_pct = 30.0,
                carbs_ratio_pct = 40.0,
                fat_ratio_pct = 30.0,
                updated_at = datetime('now')
            WHERE id = 1
            """
        )
    return {"reset": True}
