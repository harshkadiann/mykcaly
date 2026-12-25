import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiError, api, type ApiErrorKind } from '../lib/api';
import { BRAND_NAME } from '../lib/brand';
import {
  createEmptyCheckIn,
  loadAllCheckIns,
  loadCheckInGoals,
  saveAllCheckIns,
  saveCheckInGoals,
} from '../lib/checkins';
import { todayISO } from '../lib/format';
import type {
  ActivityMeta,
  CalculationSummary,
  CheckInGoals,
  DailyCheckIn,
  ExportPayload,
  FoodsResponse,
  GoalType,
  MealType,
  PageRoute,
  ProfilePayload,
  UserProfile,
  UserSettings,
  WeightsResponse,
} from '../types';

export type ConnectionStatus = 'loading' | 'connected' | 'disconnected';

export interface ConnectionErrorDetail {
  kind: ApiErrorKind;
  message: string;
  status: number;
  url: string;
  hint: string;
}

export interface ToastMessage {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  route: PageRoute;
  navigate: (next: PageRoute) => void;
  loading: boolean;
  loadingStatus: string;
  error: string | null;
  errorDetail: ConnectionErrorDetail | null;
  connectionStatus: ConnectionStatus;
  profileExists: boolean;
  profile: UserProfile | null;
  settings: UserSettings;
  summary: CalculationSummary | null;
  weights: WeightsResponse | null;
  todayFoods: FoodsResponse | null;
  history: ExportPayload | null;
  historyLoading: boolean;
  activityMeta: ActivityMeta[];
  checkIns: Record<string, DailyCheckIn>;
  checkInGoals: CheckInGoals;
  getCheckIn: (dateISO: string) => DailyCheckIn;
  updateCheckIn: (dateISO: string, patch: Partial<Omit<DailyCheckIn, 'updated_at'>>) => void;
  updateCheckInGoals: (patch: Partial<CheckInGoals>) => void;
  quickLogMeal: MealType | null;
  requestQuickAddFood: (meal?: MealType) => void;
  clearQuickLogMeal: () => void;
  refreshAll: () => Promise<void>;
  checkConnection: () => Promise<boolean>;
  refreshWeights: () => Promise<void>;
  refreshTodayFoods: () => Promise<void>;
  refreshHistory: () => Promise<void>;
  saveProfile: (payload: ProfilePayload) => Promise<void>;
  switchGoal: (goal: GoalType) => Promise<void>;
  updateSettings: (patch: Partial<Omit<UserSettings, 'id' | 'updated_at'>>) => Promise<void>;
  toast: (message: string, tone?: ToastMessage['tone']) => void;
  toasts: ToastMessage[];
  dismissToast: (id: number) => void;
}

const DEFAULT_SETTINGS: UserSettings = {
  id: 1,
  unit_system: 'metric',
  deficit_pct: 17.5,
  surplus_pct: 7.5,
  macro_mode: 'weight_based',
  protein_g_per_kg: null,
  fat_pct: null,
  protein_ratio_pct: 30,
  carbs_ratio_pct: 40,
  fat_ratio_pct: 30,
  updated_at: '',
};

const VALID_ROUTES: PageRoute[] = [
  'welcome',
  'onboarding',
  'dashboard',
  'calculator',
  'macros',
  'activity',
  'weights',
  'foods',
  'analytics',
  'settings',
];

function readHashRoute(): PageRoute | null {
  const hash = window.location.hash.replace(/^#\/?/, '').trim() as PageRoute;
  return VALID_ROUTES.includes(hash) ? hash : null;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<PageRoute>(() => readHashRoute() || 'welcome');
  const [loading, setLoading] = useState(true);
  const [loadingStatus, setLoadingStatus] = useState(`Connecting to ${BRAND_NAME} API...`);
  const [error, setError] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<ConnectionErrorDetail | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('loading');
  const [profileExists, setProfileExists] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [summary, setSummary] = useState<CalculationSummary | null>(null);
  const [weights, setWeights] = useState<WeightsResponse | null>(null);
  const [todayFoods, setTodayFoods] = useState<FoodsResponse | null>(null);
  const [history, setHistory] = useState<ExportPayload | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [activityMeta, setActivityMeta] = useState<ActivityMeta[]>([]);
  const [checkIns, setCheckIns] = useState<Record<string, DailyCheckIn>>(() => loadAllCheckIns());
  const [checkInGoals, setCheckInGoals] = useState<CheckInGoals>(() => loadCheckInGoals());
  const [quickLogMeal, setQuickLogMeal] = useState<MealType | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback((message: string, tone: ToastMessage['tone'] = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((next: PageRoute) => {
    setRoute(next);
    window.location.hash = next;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const requestQuickAddFood = useCallback(
    (meal: MealType = 'breakfast') => {
      setQuickLogMeal(meal);
      if (route !== 'foods') {
        navigate('foods');
      }
    },
    [navigate, route]
  );

  const clearQuickLogMeal = useCallback(() => {
    setQuickLogMeal(null);
  }, []);

  useEffect(() => {
    const onHash = () => {
      const r = readHashRoute();
      if (r) setRoute(r);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const getCheckIn = useCallback(
    (dateISO: string): DailyCheckIn => checkIns[dateISO] || createEmptyCheckIn(),
    [checkIns]
  );

  const updateCheckIn = useCallback(
    (dateISO: string, patch: Partial<Omit<DailyCheckIn, 'updated_at'>>) => {
      setCheckIns((prev) => {
        const current = prev[dateISO] || createEmptyCheckIn();
        const nextEntry: DailyCheckIn = {
          ...current,
          ...patch,
          updated_at: new Date().toISOString(),
        };
        if (nextEntry.water_ml < 0) nextEntry.water_ml = 0;
        const nextMap = { ...prev, [dateISO]: nextEntry };
        saveAllCheckIns(nextMap);
        return nextMap;
      });
    },
    []
  );

  const updateCheckInGoals = useCallback((patch: Partial<CheckInGoals>) => {
    setCheckInGoals((prev) => {
      const next = { ...prev, ...patch };
      saveCheckInGoals(next);
      return next;
    });
  }, []);

  const checkConnection = useCallback(async (): Promise<boolean> => {
    setConnectionStatus('loading');
    try {
      const health = await api.checkHealth(15000);
      const ok = health.status === 'healthy';
      setConnectionStatus(ok ? 'connected' : 'disconnected');
      return ok;
    } catch {
      setConnectionStatus('disconnected');
      return false;
    }
  }, []);

  const refreshHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const data = await api.exportData();
      setHistory(data);
    } catch {
      // Keep previous cached history if transient failure occurs
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const refreshWeights = useCallback(async () => {
    const data = await api.getWeights();
    setWeights(data);
    void refreshHistory();
  }, [refreshHistory]);

  const refreshTodayFoods = useCallback(async () => {
    const data = await api.getFoods(todayISO());
    setTodayFoods(data);
    void refreshHistory();
  }, [refreshHistory]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    setErrorDetail(null);
    setConnectionStatus('loading');
    setLoadingStatus(`Connecting to ${BRAND_NAME} API...`);

    try {
      const health = await api.checkHealthWithRetry((msg) => setLoadingStatus(msg));
      if (health.status !== 'healthy') {
        throw new ApiError(
          `Health endpoint responded with unexpected status: "${health.status}".`,
          200,
          'invalid_json',
          '/health',
          `Confirm the deployed backend is the ${BRAND_NAME} FastAPI service.`
        );
      }
      setConnectionStatus('connected');
      setLoadingStatus('Loading your metabolic profile...');

      const [profileRes, metaRes, weightRes, foodRes] = await Promise.all([
        api.getProfile(),
        api.getMetadata(),
        api.getWeights(),
        api.getFoods(todayISO()),
      ]);
      setProfileExists(profileRes.exists);
      setProfile(profileRes.profile);
      setSettings(profileRes.settings);
      setSummary(profileRes.summary);
      setActivityMeta(metaRes.activity_levels);
      setWeights(weightRes);
      setTodayFoods(foodRes);

      if (!readHashRoute()) {
        setRoute(profileRes.exists ? 'dashboard' : 'welcome');
      } else if (!profileRes.exists) {
        const current = readHashRoute();
        if (current && current !== 'welcome' && current !== 'onboarding') {
          setRoute('welcome');
        }
      }

      if (profileRes.exists) {
        void refreshHistory();
      } else {
        setHistory(null);
      }
    } catch (err) {
      setConnectionStatus('disconnected');
      if (err instanceof ApiError) {
        setError(err.message);
        setErrorDetail({
          kind: err.kind,
          message: err.message,
          status: err.status,
          url: err.url,
          hint: err.hint,
        });
      } else {
        const message =
          err instanceof Error ? err.message : `Unable to connect to ${BRAND_NAME} API server.`;
        setError(message);
        setErrorDetail({
          kind: 'network',
          message,
          status: 0,
          url: '/health',
          hint: 'Verify the backend server is reachable and try again.',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [refreshHistory]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const saveProfile = useCallback(
    async (payload: ProfilePayload) => {
      const res = await api.saveProfile(payload);
      setProfileExists(res.exists);
      setProfile(res.profile);
      setSettings(res.settings);
      setSummary(res.summary);
      const [wData, fData] = await Promise.all([api.getWeights(), api.getFoods(todayISO())]);
      setWeights(wData);
      setTodayFoods(fData);
      void refreshHistory();
    },
    [refreshHistory]
  );

  const switchGoal = useCallback(
    async (goal: GoalType) => {
      const res = await api.setGoal(goal);
      setProfile(res.profile);
      setSettings(res.settings);
      setSummary(res.summary);
      const fData = await api.getFoods(todayISO());
      setTodayFoods(fData);
      toast('Active goal updated & targets recalculated.');
    },
    [toast]
  );

  const updateSettings = useCallback(
    async (patch: Partial<Omit<UserSettings, 'id' | 'updated_at'>>) => {
      const res = await api.updateSettings(patch);
      setSettings(res.settings);
      if (res.summary) setSummary(res.summary);
      const fData = await api.getFoods(todayISO());
      setTodayFoods(fData);
    },
    []
  );

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        loading,
        loadingStatus,
        error,
        errorDetail,
        connectionStatus,
        profileExists,
        profile,
        settings,
        summary,
        weights,
        todayFoods,
        history,
        historyLoading,
        activityMeta,
        checkIns,
        checkInGoals,
        getCheckIn,
        updateCheckIn,
        updateCheckInGoals,
        quickLogMeal,
        requestQuickAddFood,
        clearQuickLogMeal,
        refreshAll,
        checkConnection,
        refreshWeights,
        refreshTodayFoods,
        refreshHistory,
        saveProfile,
        switchGoal,
        updateSettings,
        toast,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
