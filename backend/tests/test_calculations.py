"""Unit and API integration tests for SILYCALY calculation engine and backend."""

from __future__ import annotations

import os
import tempfile
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.calculations import (
    ACTIVITY_MULTIPLIERS,
    calculate_bmi,
    calculate_bmr,
    calculate_full_summary,
    calculate_goal_targets,
    calculate_macros,
    calculate_tdee,
)
from app.database import init_db
from app.main import app


# ---------------------------------------------------------------------------
# 1. BMR (Mifflin-St Jeor) Tests
# ---------------------------------------------------------------------------

def test_bmr_male_standard():
    # Male, 30y, 180cm, 80kg => (10*80)+(6.25*180)-(5*30)+5 = 800+1125-150+5 = 1780
    assert calculate_bmr(80, 180, 30, "male") == 1780.0


def test_bmr_female_standard():
    # Female, 28y, 165cm, 62kg => (10*62)+(6.25*165)-(5*28)-161 = 620+1031.25-140-161 = 1350.25 -> 1350.2
    bmr = calculate_bmr(62, 165, 28, "female")
    assert bmr == pytest.approx(1350.25, abs=0.1)


def test_bmr_difference_between_sexes_is_166():
    male = calculate_bmr(70, 175, 32, "male")
    female = calculate_bmr(70, 175, 32, "female")
    assert male - female == pytest.approx(166.0, abs=0.01)


# ---------------------------------------------------------------------------
# 2. BMI & TDEE Tests
# ---------------------------------------------------------------------------

def test_bmi_categories():
    assert calculate_bmi(50, 175)["category"] == "Underweight"
    assert calculate_bmi(70, 175)["category"] == "Normal Weight"
    assert calculate_bmi(82, 175)["category"] == "Overweight"
    assert calculate_bmi(100, 175)["category"] == "Obese"


@pytest.mark.parametrize(
    "level,expected_mult",
    [
        ("sedentary", 1.2),
        ("lightly_active", 1.375),
        ("moderately_active", 1.55),
        ("very_active", 1.725),
        ("extremely_active", 1.9),
    ],
)
def test_tdee_multipliers_and_exercise_burn(level, expected_mult):
    bmr = 1700.0
    weekly_ex = 2100.0  # 300 kcal/day average
    res = calculate_tdee(bmr, level, weekly_ex)
    assert res["activity_multiplier"] == expected_mult
    assert res["avg_daily_exercise_calories"] == 300
    expected_total = (bmr * expected_mult) + 300.0
    assert res["tdee"] == round(expected_total)


# ---------------------------------------------------------------------------
# 3. Calorie Goal Recommendations & Safety Guardrails
# ---------------------------------------------------------------------------

def test_goal_targets_male_fat_loss_profile():
    # Male, 30y, 180cm, 85kg -> 78kg, lightly_active (1.375), 2450 kcal/wk exercise (350/day)
    summary = calculate_full_summary(
        age=30,
        sex="male",
        height_cm=180,
        weight_kg=85,
        target_weight_kg=78,
        weekly_exercise_calories=2450,
        activity_level="lightly_active",
        selected_goal="fat_loss",
        deficit_pct=17.5,
        surplus_pct=7.5,
    )
    # BMR = 850 + 1125 - 150 + 5 = 1830
    assert summary["bmr"] == 1830
    # Non-exercise TDEE = 1830 * 1.375 = 2516.25; + 350 = 2866.25
    assert summary["energy"]["tdee"] == 2866

    fl = summary["goals"]["fat_loss"]
    assert fl["daily_calories"] == round(2866.25 * 0.825)
    assert fl["weekly_weight_change_kg_mid"] > 0.4
    assert fl["timeline"]["applicable"] is True
    assert fl["timeline"]["remaining_kg"] == 7.0
    assert fl["is_below_safety_floor"] is False

    mt = summary["goals"]["maintenance"]
    assert mt["daily_calories"] == 2866

    mg = summary["goals"]["muscle_gain"]
    assert mg["daily_calories"] == round(2866.25 * 1.075)
    assert mg["timeline"]["applicable"] is False  # target 78 < current 85


def test_safety_warnings_triggered_for_small_female_aggressive_deficit():
    summary = calculate_full_summary(
        age=42,
        sex="female",
        height_cm=155,
        weight_kg=50,
        target_weight_kg=45,
        weekly_exercise_calories=0,
        activity_level="sedentary",
        selected_goal="fat_loss",
        deficit_pct=25.0,
    )
    codes = {w["code"] for w in summary["warnings"]}
    assert "below_safety_floor" in codes
    assert "below_bmr" in codes
    assert "aggressive_deficit" in codes


def test_double_counting_and_wearable_warnings():
    summary = calculate_full_summary(
        age=26,
        sex="male",
        height_cm=178,
        weight_kg=76,
        target_weight_kg=80,
        weekly_exercise_calories=3500,
        activity_level="very_active",
        selected_goal="muscle_gain",
        surplus_pct=12.0,
    )
    codes = {w["code"] for w in summary["warnings"]}
    assert "double_count_risk" in codes
    assert "wearable_accuracy" in codes
    assert "high_surplus" in codes


def test_low_bmi_warning():
    summary = calculate_full_summary(
        age=24,
        sex="female",
        height_cm=172,
        weight_kg=50,  # BMI ~16.9
        target_weight_kg=47,
        weekly_exercise_calories=500,
        activity_level="lightly_active",
        selected_goal="fat_loss",
    )
    codes = {w["code"] for w in summary["warnings"]}
    assert "low_bmi_warning" in codes


# ---------------------------------------------------------------------------
# 4. Macronutrient Engine Tests
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("calories", [1450, 1800, 2137, 2500, 3125])
def test_macros_weight_based_reconcile_close_to_target(calories):
    macros = calculate_macros(
        target_calories=calories,
        weight_kg=75,
        goal="fat_loss",
        mode="weight_based",
    )
    assert abs(macros["macro_calories_sum"] - calories) <= 3
    assert macros["protein_g"] > 0
    assert macros["carbs_g"] >= 0
    assert macros["fat_g"] > 0
    # Verify exact float carb reconciliation yields exact target
    recomputed = (macros["protein_g"] * 4) + (macros["exact_carbs_g"] * 4) + (macros["fat_g"] * 9)
    assert recomputed == pytest.approx(calories, abs=0.5)


def test_macros_percentage_mode():
    macros = calculate_macros(
        target_calories=2000,
        weight_kg=70,
        goal="maintenance",
        mode="percentage",
        protein_ratio_pct=30,
        carbs_ratio_pct=45,
        fat_ratio_pct=25,
    )
    assert macros["protein_g"] == 150
    assert macros["fat_g"] == 56  # 500/9 = 55.55 -> 56 (504 kcal)
    # Reconciliation adjusts carbs 225 -> 224 so total equals EXACTLY 2000 kcal (600 + 896 + 504)
    assert macros["carbs_g"] == 224
    assert macros["macro_calories_sum"] == 2000


# ---------------------------------------------------------------------------
# 5. End-to-End FastAPI + SQLite Tests
# ---------------------------------------------------------------------------

@pytest.fixture()
def client(tmp_path: Path, monkeypatch):
    db_file = tmp_path / "test_caloriq.db"
    monkeypatch.setenv("CALORIQ_DB_PATH", str(db_file))
    init_db()
    with TestClient(app) as c:
        yield c


def test_full_api_lifecycle(client: TestClient):
    # Health endpoints (/health required for production + /api/health)
    rh = client.get("/health")
    assert rh.status_code == 200
    assert rh.json() == {"status": "healthy", "service": "SILYCALY API"}

    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "healthy"
    assert r.json()["service"] == "SILYCALY API"

    # Unknown API route must return JSON 404 (not SPA HTML)
    nf = client.get("/api/does-not-exist")
    assert nf.status_code == 404
    assert "application/json" in nf.headers.get("content-type", "")

    # Empty profile initially
    r = client.get("/api/profile")
    assert r.status_code == 200
    assert r.json()["exists"] is False

    # Create profile (onboarding)
    payload = {
        "name": "Alex",
        "age": 29,
        "sex": "male",
        "height_cm": 182,
        "weight_kg": 86,
        "target_weight_kg": 79,
        "weekly_exercise_calories": 2100,
        "activity_level": "lightly_active",
        "selected_goal": "fat_loss",
    }
    r = client.put("/api/profile", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert data["exists"] is True
    assert data["summary"]["bmr"] == round((10 * 86) + (6.25 * 182) - (5 * 29) + 5)
    recommended_kcal = data["summary"]["recommended_calories"]
    assert recommended_kcal > 1500

    # Validation rejects invalid age
    bad = {**payload, "age": 5}
    assert client.put("/api/profile", json=bad).status_code == 422

    # Switch goal to muscle gain and verify recalculation
    r = client.patch("/api/profile/goal", json={"selected_goal": "muscle_gain"})
    assert r.status_code == 200
    assert r.json()["summary"]["recommended_calories"] > data["summary"]["energy"]["tdee"]

    # Switch back to fat loss
    client.patch("/api/profile/goal", json={"selected_goal": "fat_loss"})

    # Weight tracker CRUD
    d1 = (date.today() - timedelta(days=14)).isoformat()
    d2 = (date.today() - timedelta(days=7)).isoformat()
    assert client.post("/api/weights", json={"logged_date": d1, "weight_kg": 88.0, "note": "Start"}).status_code == 201
    assert client.post("/api/weights", json={"logged_date": d2, "weight_kg": 87.0, "note": "Week 1"}).status_code == 201
    w_res = client.get("/api/weights").json()
    assert w_res["trends"]["count"] >= 3
    assert w_res["trends"]["avg_weekly_rate_kg"] is not None

    # Food tracker CRUD + remaining calculations
    today = date.today().isoformat()
    food_r = client.post(
        "/api/foods",
        json={
            "logged_date": today,
            "meal_type": "lunch",
            "food_name": "Chicken & Rice Bowl",
            "serving_size": "1 bowl",
            "calories": 600,
            "protein_g": 50,
            "carbs_g": 65,
            "fat_g": 12,
        },
    )
    assert food_r.status_code == 201
    food_id = food_r.json()["id"]

    daily = client.get(f"/api/foods?date={today}").json()
    assert daily["totals"]["calories"] == 600
    assert daily["remaining"]["calories"] == daily["targets"]["calories"] - 600
    assert daily["totals"]["protein_g"] == 50.0

    # Delete food
    assert client.delete(f"/api/foods/{food_id}").status_code == 200
    assert client.get(f"/api/foods?date={today}").json()["totals"]["calories"] == 0

    # Update settings (imperial + deficit 20%) and verify immediate recalculation
    sr = client.put("/api/settings", json={"unit_system": "imperial", "deficit_pct": 20.0})
    assert sr.status_code == 200
    assert sr.json()["settings"]["unit_system"] == "imperial"
    assert sr.json()["summary"]["goals"]["fat_loss"]["percentage_adjustment"] == -20.0

    # Export works
    exp = client.get("/api/settings/export").json()
    assert exp["app"] == "SILYCALY"
    assert exp["profile"]["name"] == "Alex"

    # Reset clears profile
    assert client.post("/api/settings/reset").status_code == 200
    assert client.get("/api/profile").json()["exists"] is False


def test_postgres_sql_adapter_translation():
    from app.database import _PostgresConnectionAdapter

    assert (
        _PostgresConnectionAdapter._translate_sql("SELECT * FROM weight_logs WHERE id = ?")
        == "SELECT * FROM weight_logs WHERE id = %s"
    )
    assert (
        _PostgresConnectionAdapter._translate_sql("UPDATE user_profile SET updated_at = datetime('now') WHERE id = ?")
        == "UPDATE user_profile SET updated_at = CURRENT_TIMESTAMP WHERE id = %s"
    )
    assert (
        "ON CONFLICT DO NOTHING"
        in _PostgresConnectionAdapter._translate_sql("INSERT OR IGNORE INTO user_settings (id) VALUES (1);")
    )
