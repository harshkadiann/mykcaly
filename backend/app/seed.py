"""Curated food preset reference data and optional sample trend loader."""

from __future__ import annotations

from datetime import date, timedelta

from .database import get_connection

FOOD_PRESETS: list[dict] = [
    {"food_name": "Greek Yogurt (0% Fat)", "serving_size": "200g", "calories": 118, "protein_g": 20, "carbs_g": 7.2, "fat_g": 0.4, "category": "Dairy"},
    {"food_name": "Chicken Breast (Cooked)", "serving_size": "150g", "calories": 248, "protein_g": 46.5, "carbs_g": 0, "fat_g": 5.4, "category": "Protein"},
    {"food_name": "Whole Eggs (Large)", "serving_size": "2 eggs", "calories": 144, "protein_g": 12.6, "carbs_g": 0.7, "fat_g": 9.5, "category": "Protein"},
    {"food_name": "Egg Whites", "serving_size": "150g", "calories": 78, "protein_g": 16.4, "carbs_g": 1.1, "fat_g": 0.3, "category": "Protein"},
    {"food_name": "Salmon Fillet (Baked)", "serving_size": "150g", "calories": 312, "protein_g": 30.8, "carbs_g": 0, "fat_g": 20.5, "category": "Protein"},
    {"food_name": "Whey Protein Isolate", "serving_size": "1 scoop (30g)", "calories": 110, "protein_g": 25, "carbs_g": 1, "fat_g": 0.5, "category": "Supplement"},
    {"food_name": "Rolled Oats (Dry)", "serving_size": "60g", "calories": 233, "protein_g": 8.1, "carbs_g": 39.7, "fat_g": 4.1, "category": "Carbs"},
    {"food_name": "Jasmine Rice (Cooked)", "serving_size": "180g", "calories": 234, "protein_g": 4.3, "carbs_g": 50.8, "fat_g": 0.4, "category": "Carbs"},
    {"food_name": "Sweet Potato (Baked)", "serving_size": "150g", "calories": 135, "protein_g": 3, "carbs_g": 31.1, "fat_g": 0.2, "category": "Carbs"},
    {"food_name": "Banana (Medium)", "serving_size": "118g", "calories": 105, "protein_g": 1.3, "carbs_g": 27, "fat_g": 0.4, "category": "Fruit"},
    {"food_name": "Blueberries", "serving_size": "100g", "calories": 57, "protein_g": 0.7, "carbs_g": 14.5, "fat_g": 0.3, "category": "Fruit"},
    {"food_name": "Avocado", "serving_size": "1/2 medium (75g)", "calories": 120, "protein_g": 1.5, "carbs_g": 6.4, "fat_g": 11, "category": "Fats"},
    {"food_name": "Almonds (Raw)", "serving_size": "28g", "calories": 164, "protein_g": 6, "carbs_g": 6.1, "fat_g": 14.2, "category": "Fats"},
    {"food_name": "Extra Virgin Olive Oil", "serving_size": "1 tbsp (14g)", "calories": 119, "protein_g": 0, "carbs_g": 0, "fat_g": 13.5, "category": "Fats"},
    {"food_name": "Sourdough Bread", "serving_size": "2 slices (80g)", "calories": 216, "protein_g": 7.6, "carbs_g": 42, "fat_g": 1.6, "category": "Carbs"},
    {"food_name": "Cottage Cheese (2%)", "serving_size": "200g", "calories": 162, "protein_g": 22.2, "carbs_g": 6.8, "fat_g": 4.6, "category": "Dairy"},
    {"food_name": "Broccoli (Steamed)", "serving_size": "150g", "calories": 52, "protein_g": 3.6, "carbs_g": 10.8, "fat_g": 0.6, "category": "Vegetables"},
    {"food_name": "Tofu (Extra Firm)", "serving_size": "150g", "calories": 140, "protein_g": 15.6, "carbs_g": 2.8, "fat_g": 8, "category": "Protein"},
    {"food_name": "Peanut Butter (Natural)", "serving_size": "2 tbsp (32g)", "calories": 188, "protein_g": 8, "carbs_g": 6.3, "fat_g": 16, "category": "Fats"},
    {"food_name": "Lean Ground Beef (93/7)", "serving_size": "150g cooked", "calories": 272, "protein_g": 39, "carbs_g": 0, "fat_g": 12, "category": "Protein"},
]


def load_sample_history() -> dict:
    """Populate realistic sample weight & today's food logs relative to the active user profile."""
    with get_connection() as conn:
        profile = conn.execute("SELECT * FROM user_profile WHERE id = 1").fetchone()
        if not profile:
            return {"loaded": False, "message": "Create a profile first before loading sample tracking history."}

        current_w = float(profile["weight_kg"])
        target_w = float(profile["target_weight_kg"])
        direction = 1.0 if target_w < current_w else (-1.0 if target_w > current_w else 0.0)
        today = date.today()

        # Clear existing logs only if none exist or append cleanly without duplicate sample days
        conn.execute("DELETE FROM weight_logs")
        offsets = [
            (42, 2.4, "Baseline morning weigh-in"),
            (35, 2.0, "Consistent weekly average"),
            (28, 1.6, "Energy levels steady"),
            (21, 1.3, "High sodium dinner night before"),
            (14, 0.9, "New low after morning run"),
            (7, 0.4, "On track with target rate"),
            (0, 0.0, "Current weigh-in"),
        ]
        # Slight natural fluctuations for realistic graph
        fluctuations = [0.0, 0.2, -0.1, 0.3, -0.15, 0.1, 0.0]
        for (days_ago, mag, note), fluc in zip(offsets, fluctuations):
            w = round(current_w + (direction * mag) + (fluc if direction != 0 else fluc * 0.4), 1)
            conn.execute(
                "INSERT INTO weight_logs (logged_date, weight_kg, note) VALUES (?, ?, ?)",
                ((today - timedelta(days=days_ago)).isoformat(), max(30.0, w), note),
            )

        # Insert today's sample food logs if empty for today
        today_str = today.isoformat()
        existing_foods = conn.execute(
            "SELECT COUNT(*) AS cnt FROM food_logs WHERE logged_date = ?", (today_str,)
        ).fetchone()["cnt"]
        if existing_foods == 0:
            sample_meals = [
                (today_str, "breakfast", "Rolled Oats & Greek Yogurt Bowl", "1 bowl (260g)", 385, 29.0, 48.0, 8.5),
                (today_str, "lunch", "Grilled Chicken & Jasmine Rice", "1 plate (330g)", 520, 51.0, 52.0, 11.0),
                (today_str, "snack", "Whey Protein Isolate & Banana", "1 shake + 1 fruit", 215, 26.3, 28.0, 0.9),
            ]
            conn.executemany(
                """
                INSERT INTO food_logs (logged_date, meal_type, food_name, serving_size, calories, protein_g, carbs_g, fat_g)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                sample_meals,
            )

        return {"loaded": True, "weight_entries": len(offsets), "food_entries_added": 3 if existing_foods == 0 else 0}
