"""Weight tracking CRUD and trend analytics router."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, HTTPException

from ..database import get_connection
from ..schemas import WeightLogInput, WeightLogUpdate

router = APIRouter(prefix="/api/weights", tags=["weights"])


def _compute_trends(rows: list[dict], target_weight_kg: float | None) -> dict:
    if not rows:
        return {
            "count": 0,
            "latest_kg": None,
            "starting_kg": None,
            "total_change_kg": 0.0,
            "min_kg": None,
            "max_kg": None,
            "avg_weekly_rate_kg": None,
            "distance_to_target_kg": None,
            "progress_pct": None,
            "direction": "neutral",
        }

    # Rows arrive sorted ascending by logged_date, id
    weights = [float(r["weight_kg"]) for r in rows]
    start_w = weights[0]
    latest_w = weights[-1]
    total_change = round(latest_w - start_w, 2)

    start_d = date.fromisoformat(rows[0]["logged_date"])
    latest_d = date.fromisoformat(rows[-1]["logged_date"])
    days_elapsed = (latest_d - start_d).days
    avg_weekly_rate = round((total_change / days_elapsed) * 7.0, 2) if days_elapsed >= 3 else None

    distance_to_target = None
    progress_pct = None
    direction = "neutral"
    if target_weight_kg is not None:
        distance_to_target = round(latest_w - target_weight_kg, 2)
        total_goal_delta = start_w - target_weight_kg
        if abs(total_goal_delta) >= 0.1:
            achieved = start_w - latest_w
            pct = (achieved / total_goal_delta) * 100.0
            progress_pct = round(max(0.0, min(100.0, pct)), 1)
        elif abs(distance_to_target) < 0.2:
            progress_pct = 100.0
        direction = "loss" if target_weight_kg < start_w else ("gain" if target_weight_kg > start_w else "maintain")

    return {
        "count": len(rows),
        "latest_kg": round(latest_w, 2),
        "starting_kg": round(start_w, 2),
        "total_change_kg": total_change,
        "min_kg": round(min(weights), 2),
        "max_kg": round(max(weights), 2),
        "avg_weekly_rate_kg": avg_weekly_rate,
        "distance_to_target_kg": distance_to_target,
        "progress_pct": progress_pct,
        "direction": direction,
    }


def _enrich_with_moving_avg(rows: list[dict], window: int = 3) -> list[dict]:
    enriched = []
    for i, row in enumerate(rows):
        start_idx = max(0, i - window + 1)
        vals = [float(r["weight_kg"]) for r in rows[start_idx : i + 1]]
        enriched.append(
            {
                **row,
                "moving_avg_kg": round(sum(vals) / len(vals), 2),
            }
        )
    return enriched


@router.get("")
def list_weights():
    with get_connection() as conn:
        rows = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM weight_logs ORDER BY logged_date ASC, id ASC"
            ).fetchall()
        ]
        profile = conn.execute("SELECT target_weight_kg, weight_kg FROM user_profile WHERE id = 1").fetchone()
        target_kg = float(profile["target_weight_kg"]) if profile else None
        enriched = _enrich_with_moving_avg(rows)
        trends = _compute_trends(rows, target_kg)
        return {
            "entries": enriched,
            "target_weight_kg": target_kg,
            "trends": trends,
        }


@router.post("", status_code=201)
def create_weight(payload: WeightLogInput):
    with get_connection() as conn:
        cursor = conn.execute(
            "INSERT INTO weight_logs (logged_date, weight_kg, note) VALUES (?, ?, ?)",
            (payload.logged_date, round(payload.weight_kg, 2), payload.note.strip()),
        )
        new_id = cursor.lastrowid

        # Keep profile current weight synced if this log is the latest date
        latest = conn.execute(
            "SELECT logged_date, weight_kg FROM weight_logs ORDER BY logged_date DESC, id DESC LIMIT 1"
        ).fetchone()
        if latest and latest["logged_date"] <= payload.logged_date:
            conn.execute(
                "UPDATE user_profile SET weight_kg = ?, updated_at = datetime('now') WHERE id = 1",
                (round(payload.weight_kg, 2),),
            )

        row = conn.execute("SELECT * FROM weight_logs WHERE id = ?", (new_id,)).fetchone()
        return dict(row)


@router.put("/{entry_id}")
def update_weight(entry_id: int, payload: WeightLogUpdate):
    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM weight_logs WHERE id = ?", (entry_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Weight log entry not found.")

        new_date = payload.logged_date if payload.logged_date is not None else existing["logged_date"]
        new_weight = round(payload.weight_kg, 2) if payload.weight_kg is not None else existing["weight_kg"]
        new_note = payload.note.strip() if payload.note is not None else existing["note"]

        conn.execute(
            "UPDATE weight_logs SET logged_date = ?, weight_kg = ?, note = ? WHERE id = ?",
            (new_date, new_weight, new_note, entry_id),
        )

        # Sync latest weight to profile
        latest = conn.execute(
            "SELECT weight_kg FROM weight_logs ORDER BY logged_date DESC, id DESC LIMIT 1"
        ).fetchone()
        if latest:
            conn.execute(
                "UPDATE user_profile SET weight_kg = ?, updated_at = datetime('now') WHERE id = 1",
                (float(latest["weight_kg"]),),
            )

        row = conn.execute("SELECT * FROM weight_logs WHERE id = ?", (entry_id,)).fetchone()
        return dict(row)


@router.delete("/{entry_id}")
def delete_weight(entry_id: int):
    with get_connection() as conn:
        existing = conn.execute("SELECT id FROM weight_logs WHERE id = ?", (entry_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Weight log entry not found.")
        conn.execute("DELETE FROM weight_logs WHERE id = ?", (entry_id,))
        return {"deleted": True, "id": entry_id}
