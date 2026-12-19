"""Daily food calorie tracker CRUD, presets, and daily summary router."""

from __future__ import annotations

from datetime import date
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from ..database import get_connection
from ..schemas import FoodLogInput, FoodLogUpdate
from ..seed import FOOD_PRESETS
from .profile import compute_summary_from_rows, fetch_profile_row, fetch_settings_row

router = APIRouter(prefix="/api/foods", tags=["foods"])


@router.get("/presets")
def get_food_presets(q: Optional[str] = Query(default=None)):
    if not q or not q.strip():
        return {"presets": FOOD_PRESETS}
    query = q.strip().lower()
    matches = [
        p
        for p in FOOD_PRESETS
        if query in p["food_name"].lower() or query in p["category"].lower()
    ]
    return {"presets": matches}


@router.get("")
def list_foods(logged_date: Optional[str] = Query(default=None, alias="date")):
    target_date = logged_date or date.today().isoformat()
    try:
        target_date = date.fromisoformat(target_date).isoformat()
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid date format. Use YYYY-MM-DD.") from exc

    with get_connection() as conn:
        rows = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM food_logs WHERE logged_date = ? ORDER BY id ASC",
                (target_date,),
            ).fetchall()
        ]

        total_calories = round(sum(float(r["calories"]) for r in rows))
        total_protein = round(sum(float(r["protein_g"]) for r in rows), 1)
        total_carbs = round(sum(float(r["carbs_g"]) for r in rows), 1)
        total_fat = round(sum(float(r["fat_g"]) for r in rows), 1)

        profile = fetch_profile_row(conn)
        settings = fetch_settings_row(conn)

        targets = None
        remaining = None
        if profile:
            summary = compute_summary_from_rows(profile, settings)
            targets = {
                "calories": summary["recommended_calories"],
                "protein_g": summary["macros"]["protein_g"],
                "carbs_g": summary["macros"]["carbs_g"],
                "fat_g": summary["macros"]["fat_g"],
            }
            remaining = {
                "calories": targets["calories"] - total_calories,
                "protein_g": round(targets["protein_g"] - total_protein, 1),
                "carbs_g": round(targets["carbs_g"] - total_carbs, 1),
                "fat_g": round(targets["fat_g"] - total_fat, 1),
            }

        # Aggregate meal breakdown
        meals = {"breakfast": 0, "lunch": 0, "dinner": 0, "snack": 0}
        for r in rows:
            mt = r["meal_type"]
            if mt in meals:
                meals[mt] = round(meals[mt] + float(r["calories"]))

        return {
            "date": target_date,
            "entries": rows,
            "totals": {
                "calories": total_calories,
                "protein_g": total_protein,
                "carbs_g": total_carbs,
                "fat_g": total_fat,
                "by_meal": meals,
            },
            "targets": targets,
            "remaining": remaining,
        }


@router.post("", status_code=201)
def create_food(payload: FoodLogInput):
    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO food_logs (
                logged_date, meal_type, food_name, serving_size,
                calories, protein_g, carbs_g, fat_g
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.logged_date,
                payload.meal_type,
                payload.food_name,
                payload.serving_size,
                round(payload.calories, 1),
                round(payload.protein_g, 1),
                round(payload.carbs_g, 1),
                round(payload.fat_g, 1),
            ),
        )
        row = conn.execute("SELECT * FROM food_logs WHERE id = ?", (cursor.lastrowid,)).fetchone()
        return dict(row)


@router.put("/{entry_id}")
def update_food(entry_id: int, payload: FoodLogUpdate):
    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM food_logs WHERE id = ?", (entry_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Food entry not found.")

        updates = {
            "logged_date": payload.logged_date if payload.logged_date is not None else existing["logged_date"],
            "meal_type": payload.meal_type if payload.meal_type is not None else existing["meal_type"],
            "food_name": payload.food_name.strip() if payload.food_name is not None else existing["food_name"],
            "serving_size": payload.serving_size.strip() if payload.serving_size is not None else existing["serving_size"],
            "calories": round(payload.calories, 1) if payload.calories is not None else existing["calories"],
            "protein_g": round(payload.protein_g, 1) if payload.protein_g is not None else existing["protein_g"],
            "carbs_g": round(payload.carbs_g, 1) if payload.carbs_g is not None else existing["carbs_g"],
            "fat_g": round(payload.fat_g, 1) if payload.fat_g is not None else existing["fat_g"],
        }
        conn.execute(
            """
            UPDATE food_logs
            SET logged_date = ?, meal_type = ?, food_name = ?, serving_size = ?,
                calories = ?, protein_g = ?, carbs_g = ?, fat_g = ?
            WHERE id = ?
            """,
            (
                updates["logged_date"],
                updates["meal_type"],
                updates["food_name"],
                updates["serving_size"],
                updates["calories"],
                updates["protein_g"],
                updates["carbs_g"],
                updates["fat_g"],
                entry_id,
            ),
        )
        row = conn.execute("SELECT * FROM food_logs WHERE id = ?", (entry_id,)).fetchone()
        return dict(row)


@router.delete("/{entry_id}")
def delete_food(entry_id: int):
    with get_connection() as conn:
        existing = conn.execute("SELECT id FROM food_logs WHERE id = ?", (entry_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Food entry not found.")
        conn.execute("DELETE FROM food_logs WHERE id = ?", (entry_id,))
        return {"deleted": True, "id": entry_id}
