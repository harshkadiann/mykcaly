"""Stateless calculation preview router for live sliders and what-if simulation."""

from __future__ import annotations

from fastapi import APIRouter

from ..calculations import ACTIVITY_LABELS, ACTIVITY_MULTIPLIERS, calculate_full_summary
from ..schemas import CalculatorPreviewRequest

router = APIRouter(prefix="/api/calculator", tags=["calculator"])


@router.get("/metadata")
def get_calculator_metadata():
    """Return scientific constants and non-exercise activity definitions."""
    return {
        "equation": "Mifflin-St Jeor (1990)",
        "kcal_per_kg": 7700,
        "activity_levels": [
            {
                "value": key,
                "label": ACTIVITY_LABELS[key]["label"],
                "description": ACTIVITY_LABELS[key]["description"],
                "multiplier": mult,
            }
            for key, mult in ACTIVITY_MULTIPLIERS.items()
        ],
    }


@router.post("/preview")
def preview_calculations(payload: CalculatorPreviewRequest):
    return calculate_full_summary(
        age=payload.age,
        sex=payload.sex,
        height_cm=payload.height_cm,
        weight_kg=payload.weight_kg,
        target_weight_kg=payload.target_weight_kg,
        weekly_exercise_calories=payload.weekly_exercise_calories,
        activity_level=payload.activity_level,
        selected_goal=payload.selected_goal,
        deficit_pct=payload.deficit_pct,
        surplus_pct=payload.surplus_pct,
        macro_mode=payload.macro_mode,
        protein_g_per_kg=payload.protein_g_per_kg,
        fat_pct=payload.fat_pct,
        protein_ratio_pct=payload.protein_ratio_pct,
        carbs_ratio_pct=payload.carbs_ratio_pct,
        fat_ratio_pct=payload.fat_ratio_pct,
    )
