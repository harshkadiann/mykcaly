export type Sex = 'male' | 'female';
export type ActivityLevel =
  | 'sedentary'
  | 'lightly_active'
  | 'moderately_active'
  | 'very_active'
  | 'extremely_active';
export type GoalType = 'fat_loss' | 'maintenance' | 'muscle_gain';
export type MacroMode = 'weight_based' | 'percentage';
export type UnitSystem = 'metric' | 'imperial';
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type PageRoute =
  | 'welcome'
  | 'onboarding'
  | 'dashboard'
  | 'calculator'
  | 'macros'
  | 'activity'
  | 'weights'
  | 'foods'
  | 'analytics'
  | 'settings';

export interface UserProfile {
  id: number;
  name: string;
  age: number;
  sex: Sex;
  height_cm: number;
  weight_kg: number;
  target_weight_kg: number;
  weekly_exercise_calories: number;
  activity_level: ActivityLevel;
  selected_goal: GoalType;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  id: number;
  unit_system: UnitSystem;
  deficit_pct: number;
  surplus_pct: number;
  macro_mode: MacroMode;
  protein_g_per_kg: number | null;
  fat_pct: number | null;
  protein_ratio_pct: number;
  carbs_ratio_pct: number;
  fat_ratio_pct: number;
  updated_at: string;
}

export interface BmiData {
  value: number;
  category: string;
  tone: 'info' | 'good' | 'caution' | 'warning';
  healthy_weight_min_kg: number;
  healthy_weight_max_kg: number;
}

export interface EnergyData {
  activity_level: ActivityLevel;
  activity_label: string;
  activity_multiplier: number;
  non_exercise_tdee: number;
  neat_and_tef: number;
  weekly_exercise_calories: number;
  avg_daily_exercise_calories: number;
  tdee: number;
}

export interface TimelineData {
  applicable: boolean;
  remaining_kg: number;
  estimated_weeks: number | null;
  estimated_weeks_min: number | null;
  estimated_weeks_max: number | null;
  estimated_date: string | null;
  note: string;
}

export interface GoalRecommendation {
  goal: GoalType;
  title: string;
  percentage_adjustment: number;
  daily_calories: number;
  daily_delta: number;
  weekly_delta_kcal: number;
  weekly_weight_change_kg_min: number;
  weekly_weight_change_kg_max: number;
  weekly_weight_change_kg_mid: number;
  is_below_bmr: boolean;
  is_below_safety_floor: boolean;
  safety_floor_kcal: number;
  suggested_minimum_kcal: number;
  recommended_range_label: string;
  timeline: TimelineData;
  guidance: string;
}

export interface MacroTargets {
  mode: MacroMode;
  goal: GoalType;
  target_calories: number;
  protein_g: number;
  carbs_g: number;
  exact_carbs_g: number;
  fat_g: number;
  protein_calories: number;
  carbs_calories: number;
  fat_calories: number;
  macro_calories_sum: number;
  exact_match_calories: number;
  rounding_residual_kcal: number;
  protein_pct: number;
  carbs_pct: number;
  fat_pct: number;
  protein_g_per_kg: number;
  carbs_g_per_kg: number;
  fat_g_per_kg: number;
  fiber_recommendation_g: number;
}

export interface SafetyWarning {
  code: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
}

export interface CalculationSummary {
  inputs: {
    age: number;
    sex: Sex;
    height_cm: number;
    weight_kg: number;
    target_weight_kg: number;
    weekly_exercise_calories: number;
    activity_level: ActivityLevel;
    selected_goal: GoalType;
    deficit_pct: number;
    surplus_pct: number;
  };
  bmr: number;
  bmr_exact: number;
  bmi: BmiData;
  energy: EnergyData;
  selected_goal: GoalType;
  recommended_calories: number;
  goals: Record<GoalType, GoalRecommendation>;
  macros: MacroTargets;
  macros_by_goal: Record<GoalType, MacroTargets>;
  warnings: SafetyWarning[];
  disclaimer: string;
}

export interface ProfileResponse {
  exists: boolean;
  profile: UserProfile | null;
  settings: UserSettings;
  summary: CalculationSummary | null;
}

export interface ActivityMeta {
  value: ActivityLevel;
  label: string;
  description: string;
  multiplier: number;
}

export interface WeightLogEntry {
  id: number;
  logged_date: string;
  weight_kg: number;
  note: string;
  moving_avg_kg: number;
  created_at: string;
}

export interface WeightTrends {
  count: number;
  latest_kg: number | null;
  starting_kg: number | null;
  total_change_kg: number;
  min_kg: number | null;
  max_kg: number | null;
  avg_weekly_rate_kg: number | null;
  distance_to_target_kg: number | null;
  progress_pct: number | null;
  direction: 'loss' | 'gain' | 'maintain' | 'neutral';
}

export interface WeightsResponse {
  entries: WeightLogEntry[];
  target_weight_kg: number | null;
  trends: WeightTrends;
}

export interface FoodLogEntry {
  id: number;
  logged_date: string;
  meal_type: MealType;
  food_name: string;
  serving_size: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  created_at: string;
}

export interface FoodPreset {
  food_name: string;
  serving_size: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  category: string;
}

export interface FoodsResponse {
  date: string;
  entries: FoodLogEntry[];
  totals: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    by_meal: Record<MealType, number>;
  };
  targets: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  } | null;
  remaining: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  } | null;
}

export interface ProfilePayload {
  name: string;
  age: number;
  sex: Sex;
  height_cm: number;
  weight_kg: number;
  target_weight_kg: number;
  weekly_exercise_calories: number;
  activity_level: ActivityLevel;
  selected_goal: GoalType;
}

export interface ExportPayload {
  app: string;
  profile: UserProfile | null;
  settings: UserSettings;
  weight_logs: Omit<WeightLogEntry, 'moving_avg_kg'>[];
  food_logs: FoodLogEntry[];
}

export interface DailyCheckIn {
  water_ml: number;
  steps: number | null;
  workout_minutes: number | null;
  sleep_hours: number | null;
  updated_at: string;
}

export interface CheckInGoals {
  water_ml: number;
  steps: number;
  workout_minutes: number;
  sleep_hours: number;
}
