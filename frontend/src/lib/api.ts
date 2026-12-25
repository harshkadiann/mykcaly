import type {
  ActivityMeta,
  CalculationSummary,
  ExportPayload,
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
  // Production without VITE_API_BASE_URL falls back to same-origin (single-host deployment)
  return '';
}

/**
 * Centralized base URL for every SILYCALY API call.
 * - Development: VITE_API_BASE_URL (defaults to http://127.0.0.1:8000)
 * - Production:  VITE_API_BASE_URL (e.g. https://mykcaly-1.onrender.com)
 */
export const API_BASE_URL = resolveApiBaseUrl();

export const API_CONFIGURED_LABEL = API_BASE_URL || `${window.location.origin} (same-origin)`;

export type ApiErrorKind =
  | 'cors'
  | 'timeout'
  | 'network'
  | 'unavailable'
  | 'not_found'
  | 'server_error'
  | 'invalid_json'
  | 'http_error';

export interface HealthResponse {
  status: string;
  service: string;
}

export interface DetailedHealthResponse extends HealthResponse {
  database?: string;
  ephemeral_warning?: boolean;
  version?: string;
}

export class ApiError extends Error {
  status: number;
  kind: ApiErrorKind;
  url: string;
  hint: string;

  constructor(
    message: string,
    status: number,
    kind: ApiErrorKind = 'http_error',
    url = '',
    hint = ''
  ) {
    super(message);
    this.status = status;
    this.kind = kind;
    this.url = url;
    this.hint = hint;
  }
}

export function errorKindLabel(kind: ApiErrorKind): string {
  switch (kind) {
    case 'cors':
      return 'CORS Blocked / Cross-Origin Error';
    case 'timeout':
      return 'Request Timeout (Cold Start)';
    case 'network':
      return 'Network Failure / Unreachable';
    case 'unavailable':
      return 'Backend Unavailable (502/503/504)';
    case 'not_found':
      return 'HTTP 404 — Invalid Endpoint';
    case 'server_error':
      return 'HTTP 500 — Backend Server Error';
    case 'invalid_json':
      return 'Invalid JSON Response';
    default:
      return 'API Request Error';
  }
}

const DEFAULT_TIMEOUT_MS = 35000;

async function request<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, headers: customHeaders, body, ...fetchOptions } = options;
  const url = `${API_BASE_URL}${path}`;

  // Only send Content-Type when there is a request body so GET/DELETE skip unnecessary CORS preflights
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(customHeaders as Record<string, string> | undefined),
  };
  if (body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(url, {
      ...fetchOptions,
      body,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    window.clearTimeout(timeoutId);

    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError(
        `Timed out waiting for ${url} after ${Math.round(timeoutMs / 1000)}s.`,
        0,
        'timeout',
        url,
        'Free-tier hosts like Render may take 30–50 seconds to wake from sleep. Click Retry Connection to try again.'
      );
    }

    const isCrossOrigin =
      Boolean(API_BASE_URL) &&
      !url.startsWith(window.location.origin);

    if (!navigator.onLine) {
      throw new ApiError(
        'Your browser appears to be offline.',
        0,
        'network',
        url,
        'Check your internet connection and retry.'
      );
    }

    if (isCrossOrigin) {
      throw new ApiError(
        `Could not complete cross-origin request to ${API_CONFIGURED_LABEL}. The backend may be waking up, temporarily unreachable, or blocking ${window.location.origin} via CORS.`,
        0,
        'network',
        url,
        `Check DevTools → Console/Network for the exact reason. Ensure ${API_BASE_URL}/health loads, Render is awake, and CORS_ALLOWED_ORIGINS includes "${window.location.origin}" (no trailing slash).`
      );
    }

    throw new ApiError(
      `Network error reaching backend at ${API_CONFIGURED_LABEL}.`,
      0,
      'network',
      url,
      'Verify the backend server is running and accessible from your network.'
    );
  } finally {
    window.clearTimeout(timeoutId);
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
        // Keep status message fallback
      }
    }

    if (res.status === 404) {
      const hint = !API_BASE_URL
        ? 'No VITE_API_BASE_URL was set during build, so requests went to your frontend host instead of FastAPI. Set VITE_API_BASE_URL and redeploy.'
        : `Endpoint ${path} was not found on ${API_BASE_URL}. Confirm the latest backend code is deployed.`;
      throw new ApiError(message, 404, 'not_found', url, hint);
    }

    if (res.status === 502 || res.status === 503 || res.status === 504) {
      throw new ApiError(
        `Backend service temporarily unavailable (HTTP ${res.status}).`,
        res.status,
        'unavailable',
        url,
        'The backend server may be deploying or waking from sleep. Wait a few seconds and retry.'
      );
    }

    if (res.status >= 500) {
      throw new ApiError(
        message,
        res.status,
        'server_error',
        url,
        'Check Render backend logs for the exception trace.'
      );
    }

    throw new ApiError(message, res.status, 'http_error', url);
  }

  if (!isJson) {
    throw new ApiError(
      `Expected JSON from ${url}, received ${contentType || 'non-JSON content'}.`,
      res.status,
      'invalid_json',
      url,
      'Your frontend host may be returning index.html for API paths. Verify VITE_API_BASE_URL points directly to your FastAPI backend URL.'
    );
  }

  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiError(
      `Malformed JSON returned by ${url}.`,
      res.status,
      'invalid_json',
      url,
      'Verify the backend endpoint returns valid JSON.'
    );
  }
}

export const api = {
  // Health checks
  checkHealth: (timeoutMs = DEFAULT_TIMEOUT_MS) =>
    request<HealthResponse>('/health', { timeoutMs }),
  checkDetailedHealth: () => request<DetailedHealthResponse>('/api/health'),

  /**
   * Cold-start-aware health check (retries once on timeout or 502/503/504 so
   * sleeping Render free-tier instances wake cleanly instead of failing immediately).
   */
  checkHealthWithRetry: async (
    onStatus?: (message: string) => void
  ): Promise<HealthResponse> => {
    const attempts = 2;
    let lastError: unknown;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        if (attempt > 1) {
          onStatus?.('Waking up backend server (attempt 2 of 2)...');
        }
        return await request<HealthResponse>('/health', {
          timeoutMs: attempt === 1 ? 25000 : 40000,
        });
      } catch (err) {
        lastError = err;
        const retryable =
          err instanceof ApiError &&
          (err.kind === 'timeout' || err.kind === 'unavailable' || err.kind === 'network');
        if (!retryable || attempt === attempts) {
          throw err;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 1500));
      }
    }
    throw lastError;
  },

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
  getSettings: () => request<UserSettings>('/api/settings'),
  updateSettings: (payload: Partial<Omit<UserSettings, 'id' | 'updated_at'>>) =>
    request<{ settings: UserSettings; summary: CalculationSummary | null }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  exportData: () => request<ExportPayload>('/api/settings/export'),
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
