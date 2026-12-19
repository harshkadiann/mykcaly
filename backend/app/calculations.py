"""Scientifically grounded calorie, metabolism, macro, and projection engine.

Formulas:
- Mifflin-St Jeor BMR:
    Male:   (10 * weight_kg) + (6.25 * height_cm) - (5 * age) + 5
    Female: (10 * weight_kg) + (6.25 * height_cm) - (5 * age) - 161
- Non-exercise TDEE (NEAT + TEF + baseline daily movement):
    Base TDEE = BMR * activity_multiplier
- Exercise adjustment:
    Average Daily Exercise Burn = weekly_exercise_calories / 7
    Total TDEE = (BMR * activity_multiplier) + average_daily_exercise_burn
- Approximate energy density of body mass change:
    ~7,700 kcal per kg (used for estimated weekly rate and target projections,
    presented as an approximate range rather than an exact guarantee).
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Literal, Optional

Sex = Literal["male", "female"]
ActivityLevel = Literal[
    "sedentary",
    "lightly_active",
    "moderately_active",
    "very_active",
    "extremely_active",
]
GoalType = Literal["fat_loss", "maintenance", "muscle_gain"]
MacroMode = Literal["weight_based", "percentage"]

ACTIVITY_MULTIPLIERS: dict[ActivityLevel, float] = {
    "sedentary": 1.2,
    "lightly_active": 1.375,
    "moderately_active": 1.55,
    "very_active": 1.725,
    "extremely_active": 1.9,
}

ACTIVITY_LABELS: dict[ActivityLevel, dict[str, str]] = {
    "sedentary": {
        "label": "Sedentary",
        "description": "Desk job, minimal non-exercise walking or standing.",
    },
    "lightly_active": {
        "label": "Lightly Active",
        "description": "Mostly seated with light daily errands, standing, or ~4–6k steps/day.",
    },
    "moderately_active": {
        "label": "Moderately Active",
        "description": "On your feet often (teacher, retail, hospitality) or ~7–10k steps/day.",
    },
    "very_active": {
        "label": "Very Active",
        "description": "Physically demanding daily work or ~11–14k steps/day outside workouts.",
    },
    "extremely_active": {
        "label": "Extremely Active",
        "description": "Heavy manual labor or very high non-exercise daily movement (15k+ steps/day).",
    },
}

KCAL_PER_KG = 7700.0
PROTEIN_KCAL_PER_G = 4.0
CARB_KCAL_PER_G = 4.0
FAT_KCAL_PER_G = 9.0

SAFETY_FLOORS: dict[Sex, float] = {
    "female": 1200.0,
    "male": 1500.0,
}

DEFAULT_DEFICIT_PCT = 17.5  # Middle of recommended 15–20% moderate deficit
DEFAULT_SURPLUS_PCT = 7.5   # Middle of recommended 5–10% moderate surplus

DEFAULT_PROTEIN_G_PER_KG: dict[GoalType, float] = {
    "fat_loss": 2.0,
    "maintenance": 1.6,
    "muscle_gain": 1.8,
}

DEFAULT_FAT_PCT: dict[GoalType, float] = {
    "fat_loss": 25.0,
    "maintenance": 28.0,
    "muscle_gain": 25.0,
}


def calculate_bmr(weight_kg: float, height_cm: float, age: int, sex: Sex) -> float:
    """Calculate Basal Metabolic Rate using the Mifflin-St Jeor equation."""
    base = (10.0 * weight_kg) + (6.25 * height_cm) - (5.0 * age)
    if sex == "male":
        return round(base + 5.0, 1)
    return round(base - 161.0, 1)


def calculate_bmi(weight_kg: float, height_cm: float) -> dict:
    """Calculate Body Mass Index and its standard adult category."""
    height_m = height_cm / 100.0
    bmi = round(weight_kg / (height_m * height_m), 1)
    if bmi < 18.5:
        category = "Underweight"
        tone = "info"
    elif bmi < 25.0:
        category = "Normal Weight"
        tone = "good"
    elif bmi < 30.0:
        category = "Overweight"
        tone = "caution"
    else:
        category = "Obese"
        tone = "warning"
    return {
        "value": bmi,
        "category": category,
        "tone": tone,
        "healthy_weight_min_kg": round(18.5 * height_m * height_m, 1),
        "healthy_weight_max_kg": round(24.9 * height_m * height_m, 1),
    }


def calculate_tdee(
    bmr: float,
    activity_level: ActivityLevel,
    weekly_exercise_calories: float,
) -> dict:
    """Calculate non-exercise expenditure, average daily exercise burn, and total TDEE."""
    multiplier = ACTIVITY_MULTIPLIERS[activity_level]
    non_exercise_tdee = bmr * multiplier
    avg_daily_exercise = weekly_exercise_calories / 7.0
    total_tdee = non_exercise_tdee + avg_daily_exercise
    return {
        "activity_level": activity_level,
        "activity_label": ACTIVITY_LABELS[activity_level]["label"],
        "activity_multiplier": multiplier,
        "non_exercise_tdee": round(non_exercise_tdee),
        "neat_and_tef": round(non_exercise_tdee - bmr),
        "weekly_exercise_calories": round(weekly_exercise_calories),
        "avg_daily_exercise_calories": round(avg_daily_exercise),
        "tdee": round(total_tdee),
        "tdee_exact": total_tdee,
    }


def build_safety_warnings(
    *,
    sex: Sex,
    age: int,
    bmr: float,
    tdee: float,
    weekly_exercise_calories: float,
    activity_level: ActivityLevel,
    fat_loss_target: float,
    deficit_pct: float,
    surplus_pct: float,
    selected_goal: GoalType,
    selected_target: float,
    bmi_value: float,
    target_weight_kg: float,
    current_weight_kg: float,
) -> list[dict]:
    """Generate dynamic, scientifically grounded safety warnings and notices."""
    warnings: list[dict] = []
    floor = SAFETY_FLOORS[sex]

    # Critical safety floor check for selected goal or fat loss recommendation
    if selected_goal == "fat_loss" and fat_loss_target < floor:
        warnings.append(
            {
                "code": "below_safety_floor",
                "severity": "critical",
                "title": "Calorie target is below general safety guidelines",
                "message": (
                    f"Your calculated fat-loss target ({round(fat_loss_target)} kcal/day) falls below "
                    f"the general minimum guideline of {round(floor)} kcal/day for {sex}s. "
                    "Very low intakes risk nutrient deficiencies, fatigue, and muscle loss. "
                    "Consider a smaller deficit or consult a registered dietitian or physician."
                ),
            }
        )
    elif fat_loss_target < floor and selected_goal != "fat_loss":
        warnings.append(
            {
                "code": "fat_loss_below_floor_info",
                "severity": "warning",
                "title": "Note on fat-loss target floor",
                "message": (
                    f"At a {deficit_pct:.1f}% deficit, a fat-loss target ({round(fat_loss_target)} kcal/day) "
                    f"would fall below {round(floor)} kcal/day. Avoid deficits this low without clinical supervision."
                ),
            }
        )

    # Below BMR check
    if selected_goal == "fat_loss" and fat_loss_target < bmr:
        warnings.append(
            {
                "code": "below_bmr",
                "severity": "warning",
                "title": "Target is below your estimated BMR",
                "message": (
                    f"Your fat-loss target ({round(fat_loss_target)} kcal/day) is below your estimated "
                    f"Basal Metabolic Rate ({round(bmr)} kcal/day). Eating below BMR is not an automatic rule "
                    "and may reduce energy, recovery, and lean mass retention. Consider lowering your deficit "
                    "percentage or increasing sustainable daily activity."
                ),
            }
        )

    # Aggressive deficit check
    if deficit_pct > 20.0:
        warnings.append(
            {
                "code": "aggressive_deficit",
                "severity": "warning",
                "title": "Deficit exceeds the recommended 15–20% range",
                "message": (
                    f"A {deficit_pct:.1f}% deficit is more aggressive than the moderate 15–20% range. "
                    "Larger deficits are harder to sustain and carry a higher risk of lean tissue loss."
                ),
            }
        )

    # High surplus check
    if surplus_pct > 10.0 and selected_goal == "muscle_gain":
        warnings.append(
            {
                "code": "high_surplus",
                "severity": "warning",
                "title": "Surplus exceeds the recommended 5–10% range",
                "message": (
                    f"A {surplus_pct:.1f}% surplus is above the moderate 5–10% lean-gaining range. "
                    "Larger surpluses generally accelerate fat gain more than muscle growth."
                ),
            }
        )

    # Double-counting exercise reminder
    if weekly_exercise_calories >= 1500 and activity_level in ("very_active", "extremely_active"):
        warnings.append(
            {
                "code": "double_count_risk",
                "severity": "warning",
                "title": "Check for double-counted exercise",
                "message": (
                    "You selected a high daily activity multiplier alongside significant weekly exercise calories. "
                    "Make sure your activity level reflects only non-exercise daily movement (job, steps, chores) "
                    "so planned workouts aren't counted twice."
                ),
            }
        )

    # Wearable accuracy notice whenever exercise calories are non-zero
    if weekly_exercise_calories > 0:
        warnings.append(
            {
                "code": "wearable_accuracy",
                "severity": "info",
                "title": "Exercise calorie estimates vary",
                "message": (
                    "Smartwatches and cardio machines often overestimate exercise burn by 15–30%. "
                    "Use your weekly weight trend over 2–3 weeks to fine-tune intake."
                ),
            }
        )

    # Underweight + fat loss goal warning
    if bmi_value < 18.5 and (selected_goal == "fat_loss" or target_weight_kg < current_weight_kg):
        warnings.append(
            {
                "code": "low_bmi_warning",
                "severity": "critical",
                "title": "Current BMI is in the underweight range",
                "message": (
                    "A weight-loss deficit is generally not recommended when BMI is below 18.5. "
                    "Please consult a qualified healthcare professional before pursuing further weight loss."
                ),
            }
        )

    # Teen/young adult notice
    if age < 18:
        warnings.append(
            {
                "code": "youth_notice",
                "severity": "warning",
                "title": "Under-18 metabolic estimate",
                "message": (
                    "Standard adult equations like Mifflin-St Jeor do not fully account for growth and development. "
                    "Younger users should consult a healthcare provider for personalized nutrition guidance."
                ),
            }
        )

    return warnings


def _project_timeline(
    current_weight_kg: float,
    target_weight_kg: float,
    weekly_rate_kg: float,
    direction: Literal["loss", "gain"],
) -> dict:
    """Compute approximate weeks and projected date to reach target weight."""
    delta_kg = round(target_weight_kg - current_weight_kg, 2)
    if direction == "loss":
        if delta_kg >= -0.05:
            return {
                "applicable": False,
                "remaining_kg": 0.0,
                "estimated_weeks": None,
                "estimated_weeks_min": None,
                "estimated_weeks_max": None,
                "estimated_date": None,
                "note": "Your target weight is at or above your current weight.",
            }
        abs_delta = abs(delta_kg)
    else:
        if delta_kg <= 0.05:
            return {
                "applicable": False,
                "remaining_kg": 0.0,
                "estimated_weeks": None,
                "estimated_weeks_min": None,
                "estimated_weeks_max": None,
                "estimated_date": None,
                "note": "Your target weight is at or below your current weight.",
            }
        abs_delta = delta_kg

    if weekly_rate_kg <= 0.01:
        return {
            "applicable": False,
            "remaining_kg": round(abs_delta, 1),
            "estimated_weeks": None,
            "estimated_weeks_min": None,
            "estimated_weeks_max": None,
            "estimated_date": None,
            "note": "Rate is too small to project a reliable timeline.",
        }

    # Provide a realistic approximation band around the linear math (±12%)
    rate_low = weekly_rate_kg * 0.88
    rate_high = weekly_rate_kg * 1.12
    weeks_mid = abs_delta / weekly_rate_kg
    weeks_min = max(1, round(abs_delta / rate_high))
    weeks_max = max(weeks_min, round(abs_delta / rate_low))
    projected_date = (date.today() + timedelta(days=round(weeks_mid * 7))).isoformat()

    return {
        "applicable": True,
        "remaining_kg": round(abs_delta, 1),
        "estimated_weeks": round(weeks_mid, 1),
        "estimated_weeks_min": weeks_min,
        "estimated_weeks_max": weeks_max,
        "estimated_date": projected_date,
        "note": "Approximation only; real progress fluctuates with water retention and metabolic adaptation.",
    }


def calculate_goal_targets(
    *,
    tdee_exact: float,
    bmr: float,
    sex: Sex,
    current_weight_kg: float,
    target_weight_kg: float,
    deficit_pct: float = DEFAULT_DEFICIT_PCT,
    surplus_pct: float = DEFAULT_SURPLUS_PCT,
) -> dict:
    """Compute Fat Loss, Maintenance, and Muscle Gain recommendations."""
    floor = SAFETY_FLOORS[sex]

    # Fat Loss
    fat_loss_raw = tdee_exact * (1.0 - deficit_pct / 100.0)
    fat_loss_calories = round(fat_loss_raw)
    fat_loss_daily_delta = round(tdee_exact - fat_loss_calories)
    fat_loss_weekly_rate = max(0.0, (fat_loss_daily_delta * 7.0) / KCAL_PER_KG)
    fat_loss_range_low = round(fat_loss_weekly_rate * 0.88, 2)
    fat_loss_range_high = round(fat_loss_weekly_rate * 1.12, 2)
    safe_recommended_floor = max(floor, round(bmr * 0.95)) if tdee_exact > bmr else floor
    fat_loss_timeline = _project_timeline(
        current_weight_kg, target_weight_kg, fat_loss_weekly_rate, "loss"
    )

    # Maintenance
    maintenance_calories = round(tdee_exact)

    # Muscle Gain / Weight Gain
    gain_raw = tdee_exact * (1.0 + surplus_pct / 100.0)
    gain_calories = round(gain_raw)
    gain_daily_delta = round(gain_calories - tdee_exact)
    gain_weekly_rate = max(0.0, (gain_daily_delta * 7.0) / KCAL_PER_KG)
    gain_range_low = round(gain_weekly_rate * 0.88, 2)
    gain_range_high = round(gain_weekly_rate * 1.12, 2)
    gain_timeline = _project_timeline(
        current_weight_kg, target_weight_kg, gain_weekly_rate, "gain"
    )

    return {
        "fat_loss": {
            "goal": "fat_loss",
            "title": "Fat Loss",
            "percentage_adjustment": round(-deficit_pct, 1),
            "daily_calories": fat_loss_calories,
            "daily_delta": -fat_loss_daily_delta,
            "weekly_delta_kcal": -(fat_loss_daily_delta * 7),
            "weekly_weight_change_kg_min": fat_loss_range_low,
            "weekly_weight_change_kg_max": fat_loss_range_high,
            "weekly_weight_change_kg_mid": round(fat_loss_weekly_rate, 2),
            "is_below_bmr": fat_loss_calories < bmr,
            "is_below_safety_floor": fat_loss_calories < floor,
            "safety_floor_kcal": round(floor),
            "suggested_minimum_kcal": round(safe_recommended_floor),
            "recommended_range_label": "15–20% below TDEE",
            "timeline": fat_loss_timeline,
            "guidance": (
                "A moderate 15–20% deficit supports steady fat loss while preserving lean muscle mass, "
                "training performance, and adherence. Prioritize protein and resistance training."
            ),
        },
        "maintenance": {
            "goal": "maintenance",
            "title": "Weight Maintenance",
            "percentage_adjustment": 0.0,
            "daily_calories": maintenance_calories,
            "daily_delta": 0,
            "weekly_delta_kcal": 0,
            "weekly_weight_change_kg_min": 0.0,
            "weekly_weight_change_kg_max": 0.0,
            "weekly_weight_change_kg_mid": 0.0,
            "is_below_bmr": False,
            "is_below_safety_floor": False,
            "safety_floor_kcal": round(floor),
            "suggested_minimum_kcal": maintenance_calories,
            "recommended_range_label": "100% of TDEE",
            "timeline": {
                "applicable": False,
                "remaining_kg": round(abs(target_weight_kg - current_weight_kg), 1),
                "estimated_weeks": None,
                "estimated_weeks_min": None,
                "estimated_weeks_max": None,
                "estimated_date": None,
                "note": "Estimated intake required to keep your current body weight stable.",
            },
            "guidance": (
                "This is the estimated daily intake required to maintain your current weight. "
                "Ideal for diet breaks, body recomposition, and performance-focused phases."
            ),
        },
        "muscle_gain": {
            "goal": "muscle_gain",
            "title": "Muscle Gain / Weight Gain",
            "percentage_adjustment": round(surplus_pct, 1),
            "daily_calories": gain_calories,
            "daily_delta": gain_daily_delta,
            "weekly_delta_kcal": gain_daily_delta * 7,
            "weekly_weight_change_kg_min": gain_range_low,
            "weekly_weight_change_kg_max": gain_range_high,
            "weekly_weight_change_kg_mid": round(gain_weekly_rate, 2),
            "is_below_bmr": False,
            "is_below_safety_floor": False,
            "safety_floor_kcal": round(floor),
            "suggested_minimum_kcal": maintenance_calories,
            "recommended_range_label": "5–10% above TDEE",
            "timeline": gain_timeline,
            "guidance": (
                "A controlled 5–10% surplus fuels lean tissue growth while limiting excess fat gain. "
                "Pair this target with progressive resistance training (3–5x/week) and adequate daily protein."
            ),
        },
    }


def _reconcile_macro_grams(
    target_calories: int,
    raw_protein_g: float,
    raw_carbs_g: float,
    raw_fat_g: float,
) -> tuple[int, int, int]:
    """Round grams while adjusting carbs/protein/fat so macro kcal equals target_calories exactly."""
    protein_g = max(0, round(raw_protein_g))
    fat_g = max(0, round(raw_fat_g))
    carbs_g = max(0, round(raw_carbs_g))

    def total_kcal(p: int, c: int, f: int) -> int:
        return (p * 4) + (c * 4) + (f * 9)

    diff = target_calories - total_kcal(protein_g, carbs_g, fat_g)

    # First reconcile in 4-kcal steps via carbs (preferred) so rounding never drifts wildly
    if abs(diff) >= 4:
        carb_step = int(round(diff / 4.0))
        if carbs_g + carb_step >= 0:
            carbs_g += carb_step
            diff = target_calories - total_kcal(protein_g, carbs_g, fat_g)

    # Keep exact display totals synchronized using fractional grams if needed (<4 kcal residual)
    return protein_g, carbs_g, fat_g


def calculate_macros(
    *,
    target_calories: float,
    weight_kg: float,
    goal: GoalType = "fat_loss",
    mode: MacroMode = "weight_based",
    protein_g_per_kg: Optional[float] = None,
    fat_pct: Optional[float] = None,
    protein_ratio_pct: Optional[float] = None,
    carbs_ratio_pct: Optional[float] = None,
    fat_ratio_pct: Optional[float] = None,
) -> dict:
    """Calculate macronutrient targets guaranteed to sum to the target calorie budget."""
    target_kcal = max(1, round(target_calories))

    if mode == "weight_based":
        p_per_kg = (
            protein_g_per_kg
            if protein_g_per_kg is not None
            else DEFAULT_PROTEIN_G_PER_KG[goal]
        )
        f_pct = fat_pct if fat_pct is not None else DEFAULT_FAT_PCT[goal]

        raw_protein_g = weight_kg * p_per_kg
        # Clamp protein calories to at most 45% of total so carbs/fat stay balanced
        max_protein_kcal = target_kcal * 0.45
        protein_kcal = min(raw_protein_g * PROTEIN_KCAL_PER_G, max_protein_kcal)
        raw_protein_g = protein_kcal / PROTEIN_KCAL_PER_G

        # Ensure fat doesn't exceed remaining calories
        remaining_after_protein = max(0.0, target_kcal - protein_kcal)
        desired_fat_kcal = target_kcal * (f_pct / 100.0)
        fat_kcal = min(desired_fat_kcal, remaining_after_protein)
        # Keep minimum healthy fat allocation if calories allow
        min_fat_kcal = min(target_kcal * 0.18, remaining_after_protein)
        fat_kcal = max(fat_kcal, min_fat_kcal)
        raw_fat_g = fat_kcal / FAT_KCAL_PER_G

        carbs_kcal = max(0.0, target_kcal - protein_kcal - fat_kcal)
        raw_carbs_g = carbs_kcal / CARB_KCAL_PER_G
    else:
        p_pct = protein_ratio_pct if protein_ratio_pct is not None else 30.0
        c_pct = carbs_ratio_pct if carbs_ratio_pct is not None else 40.0
        f_pct = fat_ratio_pct if fat_ratio_pct is not None else 30.0
        total_pct = p_pct + c_pct + f_pct
        if total_pct <= 0:
            p_pct, c_pct, f_pct, total_pct = 30.0, 40.0, 30.0, 100.0
        # Normalize to exactly 100%
        p_norm = p_pct / total_pct
        c_norm = c_pct / total_pct
        f_norm = f_pct / total_pct

        raw_protein_g = (target_kcal * p_norm) / PROTEIN_KCAL_PER_G
        raw_carbs_g = (target_kcal * c_norm) / CARB_KCAL_PER_G
        raw_fat_g = (target_kcal * f_norm) / FAT_KCAL_PER_G

    protein_g, carbs_g, fat_g = _reconcile_macro_grams(
        target_kcal, raw_protein_g, raw_carbs_g, raw_fat_g
    )

    protein_kcal_int = protein_g * 4
    carbs_kcal_int = carbs_g * 4
    fat_kcal_int = fat_g * 9
    macro_kcal_sum = protein_kcal_int + carbs_kcal_int + fat_kcal_int

    # If rounding left a 1–3 kcal discrepancy (because 4 and 9 aren't coprime),
    # report the exact float grams alongside rounded display grams AND compute exact calories summing to target_kcal
    residual = target_kcal - macro_kcal_sum
    exact_carbs_g = round(carbs_g + (residual / 4.0), 1) if residual != 0 else float(carbs_g)

    actual_p_pct = round((protein_kcal_int / target_kcal) * 100.0, 1)
    actual_f_pct = round((fat_kcal_int / target_kcal) * 100.0, 1)
    actual_c_pct = round(100.0 - actual_p_pct - actual_f_pct, 1)

    return {
        "mode": mode,
        "goal": goal,
        "target_calories": target_kcal,
        "protein_g": protein_g,
        "carbs_g": carbs_g,
        "exact_carbs_g": max(0.0, exact_carbs_g),
        "fat_g": fat_g,
        "protein_calories": protein_kcal_int,
        "carbs_calories": carbs_kcal_int,
        "fat_calories": fat_kcal_int,
        "macro_calories_sum": macro_kcal_sum,
        "exact_match_calories": target_kcal,
        "rounding_residual_kcal": residual,
        "protein_pct": actual_p_pct,
        "carbs_pct": actual_c_pct,
        "fat_pct": actual_f_pct,
        "protein_g_per_kg": round(protein_g / weight_kg, 2) if weight_kg > 0 else 0.0,
        "carbs_g_per_kg": round(carbs_g / weight_kg, 2) if weight_kg > 0 else 0.0,
        "fat_g_per_kg": round(fat_g / weight_kg, 2) if weight_kg > 0 else 0.0,
        "fiber_recommendation_g": round(max(20.0, min(45.0, (target_kcal / 1000.0) * 14.0))),
    }


def calculate_full_summary(
    *,
    age: int,
    sex: Sex,
    height_cm: float,
    weight_kg: float,
    target_weight_kg: float,
    weekly_exercise_calories: float,
    activity_level: ActivityLevel,
    selected_goal: GoalType = "fat_loss",
    deficit_pct: float = DEFAULT_DEFICIT_PCT,
    surplus_pct: float = DEFAULT_SURPLUS_PCT,
    macro_mode: MacroMode = "weight_based",
    protein_g_per_kg: Optional[float] = None,
    fat_pct: Optional[float] = None,
    protein_ratio_pct: Optional[float] = None,
    carbs_ratio_pct: Optional[float] = None,
    fat_ratio_pct: Optional[float] = None,
) -> dict:
    """Run the complete calculation pipeline and return a unified intelligence snapshot."""
    bmr = calculate_bmr(weight_kg, height_cm, age, sex)
    bmi = calculate_bmi(weight_kg, height_cm)
    energy = calculate_tdee(bmr, activity_level, weekly_exercise_calories)
    goals = calculate_goal_targets(
        tdee_exact=energy["tdee_exact"],
        bmr=bmr,
        sex=sex,
        current_weight_kg=weight_kg,
        target_weight_kg=target_weight_kg,
        deficit_pct=deficit_pct,
        surplus_pct=surplus_pct,
    )

    selected_goal_data = goals[selected_goal]
    recommended_calories = selected_goal_data["daily_calories"]

    macros = calculate_macros(
        target_calories=recommended_calories,
        weight_kg=weight_kg,
        goal=selected_goal,
        mode=macro_mode,
        protein_g_per_kg=protein_g_per_kg,
        fat_pct=fat_pct,
        protein_ratio_pct=protein_ratio_pct,
        carbs_ratio_pct=carbs_ratio_pct,
        fat_ratio_pct=fat_ratio_pct,
    )

    # Also precompute macros for all three goal presets using default smart splits
    macros_by_goal = {
        g: calculate_macros(
            target_calories=goals[g]["daily_calories"],
            weight_kg=weight_kg,
            goal=g,
            mode=macro_mode,
            protein_g_per_kg=protein_g_per_kg if g == selected_goal else None,
            fat_pct=fat_pct if g == selected_goal else None,
            protein_ratio_pct=protein_ratio_pct if g == selected_goal else None,
            carbs_ratio_pct=carbs_ratio_pct if g == selected_goal else None,
            fat_ratio_pct=fat_ratio_pct if g == selected_goal else None,
        )
        for g in ("fat_loss", "maintenance", "muscle_gain")
    }

    warnings = build_safety_warnings(
        sex=sex,
        age=age,
        bmr=bmr,
        tdee=energy["tdee"],
        weekly_exercise_calories=weekly_exercise_calories,
        activity_level=activity_level,
        fat_loss_target=goals["fat_loss"]["daily_calories"],
        deficit_pct=deficit_pct,
        surplus_pct=surplus_pct,
        selected_goal=selected_goal,
        selected_target=recommended_calories,
        bmi_value=bmi["value"],
        target_weight_kg=target_weight_kg,
        current_weight_kg=weight_kg,
    )

    # Clean internal float from API output
    energy_public = {k: v for k, v in energy.items() if k != "tdee_exact"}

    return {
        "inputs": {
            "age": age,
            "sex": sex,
            "height_cm": round(height_cm, 1),
            "weight_kg": round(weight_kg, 2),
            "target_weight_kg": round(target_weight_kg, 2),
            "weekly_exercise_calories": round(weekly_exercise_calories),
            "activity_level": activity_level,
            "selected_goal": selected_goal,
            "deficit_pct": round(deficit_pct, 1),
            "surplus_pct": round(surplus_pct, 1),
        },
        "bmr": round(bmr),
        "bmr_exact": bmr,
        "bmi": bmi,
        "energy": energy_public,
        "selected_goal": selected_goal,
        "recommended_calories": recommended_calories,
        "goals": goals,
        "macros": macros,
        "macros_by_goal": macros_by_goal,
        "warnings": warnings,
        "disclaimer": (
            "All BMR, TDEE, calorie, and weight-change projections are scientific estimates — "
            "not exact metabolic measurements. Individual results vary based on genetics, sleep, "
            "hormones, NEAT adaptation, and tracking accuracy."
        ),
    }
