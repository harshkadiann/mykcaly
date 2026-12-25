import type { CheckInGoals, DailyCheckIn } from '../types';

const CHECKINS_STORAGE_KEY = 'silycaly_daily_checkins_v1';
const GOALS_STORAGE_KEY = 'silycaly_checkin_goals_v1';

export const DEFAULT_CHECKIN_GOALS: CheckInGoals = {
  water_ml: 2500,
  steps: 8000,
  workout_minutes: 45,
  sleep_hours: 8,
};

export function createEmptyCheckIn(): DailyCheckIn {
  return {
    water_ml: 0,
    steps: null,
    workout_minutes: null,
    sleep_hours: null,
    updated_at: '',
  };
}

export function loadAllCheckIns(): Record<string, DailyCheckIn> {
  try {
    const raw = window.localStorage.getItem(CHECKINS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<DailyCheckIn>>;
    if (!parsed || typeof parsed !== 'object') return {};
    const normalized: Record<string, DailyCheckIn> = {};
    for (const [dateKey, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== 'object') continue;
      normalized[dateKey] = {
        water_ml: typeof entry.water_ml === 'number' && entry.water_ml >= 0 ? entry.water_ml : 0,
        steps: typeof entry.steps === 'number' && entry.steps >= 0 ? entry.steps : null,
        workout_minutes:
          typeof entry.workout_minutes === 'number' && entry.workout_minutes >= 0
            ? entry.workout_minutes
            : null,
        sleep_hours:
          typeof entry.sleep_hours === 'number' && entry.sleep_hours >= 0
            ? entry.sleep_hours
            : null,
        updated_at: typeof entry.updated_at === 'string' ? entry.updated_at : '',
      };
    }
    return normalized;
  } catch {
    return {};
  }
}

export function saveAllCheckIns(map: Record<string, DailyCheckIn>): void {
  try {
    window.localStorage.setItem(CHECKINS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

export function loadCheckInGoals(): CheckInGoals {
  try {
    const raw = window.localStorage.getItem(GOALS_STORAGE_KEY);
    if (!raw) return DEFAULT_CHECKIN_GOALS;
    const parsed = JSON.parse(raw) as Partial<CheckInGoals>;
    return {
      water_ml:
        typeof parsed.water_ml === 'number' && parsed.water_ml > 0
          ? parsed.water_ml
          : DEFAULT_CHECKIN_GOALS.water_ml,
      steps:
        typeof parsed.steps === 'number' && parsed.steps > 0
          ? parsed.steps
          : DEFAULT_CHECKIN_GOALS.steps,
      workout_minutes:
        typeof parsed.workout_minutes === 'number' && parsed.workout_minutes > 0
          ? parsed.workout_minutes
          : DEFAULT_CHECKIN_GOALS.workout_minutes,
      sleep_hours:
        typeof parsed.sleep_hours === 'number' && parsed.sleep_hours > 0
          ? parsed.sleep_hours
          : DEFAULT_CHECKIN_GOALS.sleep_hours,
    };
  } catch {
    return DEFAULT_CHECKIN_GOALS;
  }
}

export function saveCheckInGoals(goals: CheckInGoals): void {
  try {
    window.localStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify(goals));
  } catch {
    // Ignore storage quota errors
  }
}

export function hasAnyCheckInValue(entry: DailyCheckIn | undefined): boolean {
  if (!entry) return false;
  return (
    entry.water_ml > 0 ||
    (entry.steps !== null && entry.steps >= 0) ||
    (entry.workout_minutes !== null && entry.workout_minutes >= 0) ||
    (entry.sleep_hours !== null && entry.sleep_hours >= 0)
  );
}
