"""Pydantic schemas for request validation and response serialization."""

from __future__ import annotations

from datetime import date
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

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
UnitSystem = Literal["metric", "imperial"]
MealType = Literal["breakfast", "lunch", "dinner", "snack"]


class ProfileInput(BaseModel):
    name: str = Field(default="Athlete", min_length=1, max_length=60)
    age: int = Field(..., ge=14, le=100, description="Age in years")
    sex: Sex = Field(..., description="Biological sex required for Mifflin-St Jeor equation")
    height_cm: float = Field(..., ge=100.0, le=250.0, description="Height in centimeters")
    weight_kg: float = Field(..., ge=30.0, le=300.0, description="Current weight in kilograms")
    target_weight_kg: float = Field(..., ge=30.0, le=300.0, description="Target weight in kilograms")
    weekly_exercise_calories: float = Field(
        default=0.0, ge=0.0, le=25000.0, description="Planned weekly exercise calories burned"
    )
    activity_level: ActivityLevel = Field(..., description="Non-exercise daily activity multiplier")
    selected_goal: GoalType = Field(default="fat_loss")

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        return cleaned or "Athlete"


class GoalUpdate(BaseModel):
    selected_goal: GoalType


class SettingsUpdate(BaseModel):
    unit_system: Optional[UnitSystem] = None
    deficit_pct: Optional[float] = Field(default=None, ge=5.0, le=35.0)
    surplus_pct: Optional[float] = Field(default=None, ge=2.0, le=25.0)
    macro_mode: Optional[MacroMode] = None
    protein_g_per_kg: Optional[float] = Field(default=None, ge=0.8, le=3.5)
    fat_pct: Optional[float] = Field(default=None, ge=15.0, le=50.0)
    protein_ratio_pct: Optional[float] = Field(default=None, ge=10.0, le=60.0)
    carbs_ratio_pct: Optional[float] = Field(default=None, ge=5.0, le=75.0)
    fat_ratio_pct: Optional[float] = Field(default=None, ge=15.0, le=60.0)


class CalculatorPreviewRequest(BaseModel):
    age: int = Field(..., ge=14, le=100)
    sex: Sex
    height_cm: float = Field(..., ge=100.0, le=250.0)
    weight_kg: float = Field(..., ge=30.0, le=300.0)
    target_weight_kg: float = Field(..., ge=30.0, le=300.0)
    weekly_exercise_calories: float = Field(default=0.0, ge=0.0, le=25000.0)
    activity_level: ActivityLevel
    selected_goal: GoalType = "fat_loss"
    deficit_pct: float = Field(default=17.5, ge=5.0, le=35.0)
    surplus_pct: float = Field(default=7.5, ge=2.0, le=25.0)
    macro_mode: MacroMode = "weight_based"
    protein_g_per_kg: Optional[float] = Field(default=None, ge=0.8, le=3.5)
    fat_pct: Optional[float] = Field(default=None, ge=15.0, le=50.0)
    protein_ratio_pct: Optional[float] = Field(default=None, ge=10.0, le=60.0)
    carbs_ratio_pct: Optional[float] = Field(default=None, ge=5.0, le=75.0)
    fat_ratio_pct: Optional[float] = Field(default=None, ge=15.0, le=60.0)


class WeightLogInput(BaseModel):
    logged_date: str = Field(default_factory=lambda: date.today().isoformat())
    weight_kg: float = Field(..., ge=30.0, le=300.0)
    note: str = Field(default="", max_length=200)

    @field_validator("logged_date")
    @classmethod
    def validate_date(cls, v: str) -> str:
        parsed = date.fromisoformat(v)
        return parsed.isoformat()


class WeightLogUpdate(BaseModel):
    logged_date: Optional[str] = None
    weight_kg: Optional[float] = Field(default=None, ge=30.0, le=300.0)
    note: Optional[str] = Field(default=None, max_length=200)

    @field_validator("logged_date")
    @classmethod
    def validate_date(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return date.fromisoformat(v).isoformat()


class FoodLogInput(BaseModel):
    logged_date: str = Field(default_factory=lambda: date.today().isoformat())
    meal_type: MealType = "snack"
    food_name: str = Field(..., min_length=1, max_length=120)
    serving_size: str = Field(..., min_length=1, max_length=60)
    calories: float = Field(..., ge=0.0, le=10000.0)
    protein_g: float = Field(default=0.0, ge=0.0, le=1000.0)
    carbs_g: float = Field(default=0.0, ge=0.0, le=1500.0)
    fat_g: float = Field(default=0.0, ge=0.0, le=1000.0)

    @field_validator("logged_date")
    @classmethod
    def validate_date(cls, v: str) -> str:
        return date.fromisoformat(v).isoformat()

    @field_validator("food_name", "serving_size")
    @classmethod
    def strip_text(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty")
        return cleaned


class FoodLogUpdate(BaseModel):
    logged_date: Optional[str] = None
    meal_type: Optional[MealType] = None
    food_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    serving_size: Optional[str] = Field(default=None, min_length=1, max_length=60)
    calories: Optional[float] = Field(default=None, ge=0.0, le=10000.0)
    protein_g: Optional[float] = Field(default=None, ge=0.0, le=1000.0)
    carbs_g: Optional[float] = Field(default=None, ge=0.0, le=1500.0)
    fat_g: Optional[float] = Field(default=None, ge=0.0, le=1000.0)

    @field_validator("logged_date")
    @classmethod
    def validate_date(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return date.fromisoformat(v).isoformat()
