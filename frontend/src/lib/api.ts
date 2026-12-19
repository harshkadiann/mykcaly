import type {
  ActivityMeta,
  CalculationSummary,
  FoodLogEntry,
  FoodPreset,
  FoodsResponse,
  GoalType,
  MacroMode,
  MealType,
  ProfilePayload,
  ProfileResponse,
  UserSettings,
  WeightLogEntry,
  WeightsResponse,
} from '../types';

function resolveApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (import.meta.env.DEV) return 'http://127.0.0.1:8000';
  // Production without VITE_API_BASE_URL falls back to same-origin (single-server deploy)
  return '';
}

/**
 * Centralized base URL for every CALORIQ API call.
 * - Development: VITE_API_BASE_URL (defaults to http://127.0.0.1:8000)
 * - Production:  VITE_API_BASE_URL set to the deployed FastAPI origin
 */
export const API_BASE_URL = resolveApiBaseUrl();

export const API_CONFIGURED_LABEL = API_BASE_URL || `${window.location.origin} (same-origin)`;

export interface HealthResponse {
  status: string;
  service: string;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new ApiError(
      `Network error reaching backend at ${API_CONFIGURED_LABEL}. Confirm the FastAPI server is running and CORS allows ${window.location.origin}.`,
      0
    );
  }

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (isJson) {
      try {
        const data = await res.json();
        if (typeof data?.detail === 'string') {
          message = data.detail;
        } else if (Array.isArray(data?.detail) && data.detail.length > 0) {
          const first = data.detail[0];
          const field = Array.isArray(first.loc) ? first.loc[first.loc.length - 1] : '';
          message = field ? `${field}: ${first.msg}` : first.msg;
        }
      } catch {
        // Keep status fallback message
      }
    } else if (res.status === 404 && !API_BASE_URL) {
      message =
        'API endpoint returned 404. Set VITE_API_BASE_URL to your deployed FastAPI backend URL and rebuild the frontend.';
    }
    throw new ApiError(message, res.status);
  }

  if (!isJson) {
    throw new ApiError(
      `Expected JSON from ${url}, received ${contentType || 'unknown content'}. Verify VITE_API_BASE_URL points to the FastAPI backend.`,
      res.status
    );
  }

  return (await res.json()) as T;
}

export const api = {
  // Health check
  checkHealth: () => request<HealthResponse>('/health'),

  // Profile
  getProfile: () => request<ProfileResponse>('/api/profile'),
  saveProfile: (payload: ProfilePayload) =>
    request<ProfileResponse>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  setGoal: (selected_goal: GoalType) =>
    request<ProfileResponse>('/api/profile/goal', {
      method: 'PATCH',
      body: JSON.stringify({ selected_goal }),
    }),

  // Calculator
  getMetadata: () =>
    request<{ equation: string; kcal_per_kg: number; activity_levels: ActivityMeta[] }>(
      '/api/calculator/metadata'
    ),
  previewCalculations: (
    payload: Omit<ProfilePayload, 'name'> & {
      deficit_pct?: number;
      surplus_pct?: number;
      macro_mode?: MacroMode;
      protein_g_per_kg?: number | null;
      fat_pct?: number | null;
      protein_ratio_pct?: number | null;
      carbs_ratio_pct?: number | null;
      fat_ratio_pct?: number | null;
    }
  ) =>
    request<CalculationSummary>('/api/calculator/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Weights
  getWeights: () => request<WeightsResponse>('/api/weights'),
  addWeight: (payload: { logged_date: string; weight_kg: number; note?: string }) =>
    request<WeightLogEntry>('/api/weights', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateWeight: (
    id: number,
    payload: Partial<{ logged_date: string; weight_kg: number; note: string }>
  ) =>
    request<WeightLogEntry>(`/api/weights/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteWeight: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/api/weights/${id}`, {
      method: 'DELETE',
    }),

  // Foods
  getFoods: (date: string) =>
    request<FoodsResponse>(`/api/foods?date=${encodeURIComponent(date)}`),
  getFoodPresets: (q?: string) =>
    request<{ presets: FoodPreset[] }>(
      q ? `/api/foods/presets?q=${encodeURIComponent(q)}` : '/api/foods/presets'
    ),
  addFood: (payload: {
    logged_date: string;
    meal_type: MealType;
    food_name: string;
    serving_size: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }) =>
    request<FoodLogEntry>('/api/foods', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateFood: (
    id: number,
    payload: Partial<{
      logged_date: string;
      meal_type: MealType;
      food_name: string;
      serving_size: string;
      calories: number;
      protein_g: number;
      carbs_g: number;
      fat_g: number;
    }>
  ) =>
    request<FoodLogEntry>(`/api/foods/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteFood: (id: number) =>
    request<{ deleted: boolean; id: number }>(`/api/foods/${id}`, {
      method: 'DELETE',
    }),

  // Settings
  updateSettings: (payload: Partial<Omit<UserSettings, 'id' | 'updated_at'>>) =>
    request<{ settings: UserSettings; summary: CalculationSummary | null }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  exportData: () => request<Record<string, unknown>>('/api/settings/export'),
  loadSampleHistory: () =>
    request<{
      loaded: boolean;
      weight_entries?: number;
      food_entries_added?: number;
      message?: string;
    }>('/api/settings/sample-history', { method: 'POST' }),
  resetAllData: () =>
    request<{ reset: boolean }>('/api/settings/reset', {
      method: 'POST',
    }),
};
