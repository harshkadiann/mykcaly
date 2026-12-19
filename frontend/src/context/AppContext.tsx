import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { todayISO } from '../lib/format';
import type {
  ActivityMeta,
  CalculationSummary,
  FoodsResponse,
  GoalType,
  PageRoute,
  ProfilePayload,
  UserProfile,
  UserSettings,
  WeightsResponse,
} from '../types';

export type ConnectionStatus = 'loading' | 'connected' | 'disconnected';

export interface ToastMessage {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  route: PageRoute;
  navigate: (next: PageRoute) => void;
  loading: boolean;
  error: string | null;
  connectionStatus: ConnectionStatus;
  profileExists: boolean;
  profile: UserProfile | null;
  settings: UserSettings;
  summary: CalculationSummary | null;
  weights: WeightsResponse | null;
  todayFoods: FoodsResponse | null;
  activityMeta: ActivityMeta[];
  refreshAll: () => Promise<void>;
  checkConnection: () => Promise<boolean>;
  refreshWeights: () => Promise<void>;
  refreshTodayFoods: () => Promise<void>;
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
  'weights',
  'foods',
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
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('loading');
  const [profileExists, setProfileExists] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [summary, setSummary] = useState<CalculationSummary | null>(null);
  const [weights, setWeights] = useState<WeightsResponse | null>(null);
  const [todayFoods, setTodayFoods] = useState<FoodsResponse | null>(null);
  const [activityMeta, setActivityMeta] = useState<ActivityMeta[]>([]);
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

  useEffect(() => {
    const onHash = () => {
      const r = readHashRoute();
      if (r) setRoute(r);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const checkConnection = useCallback(async (): Promise<boolean> => {
    setConnectionStatus('loading');
    try {
      const health = await api.checkHealth();
      const ok = health.status === 'healthy';
      setConnectionStatus(ok ? 'connected' : 'disconnected');
      return ok;
    } catch {
      setConnectionStatus('disconnected');
      return false;
    }
  }, []);

  const refreshWeights = useCallback(async () => {
    const data = await api.getWeights();
    setWeights(data);
  }, []);

  const refreshTodayFoods = useCallback(async () => {
    const data = await api.getFoods(todayISO());
    setTodayFoods(data);
  }, []);

  const refreshAll = useCallback(async () => {
    setError(null);
    setConnectionStatus('loading');
    try {
      // Verify backend health endpoint first
      const health = await api.checkHealth();
      if (health.status !== 'healthy') {
        throw new Error('Backend health check did not report healthy status.');
      }
      setConnectionStatus('connected');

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
    } catch (err) {
      setConnectionStatus('disconnected');
      setError(err instanceof Error ? err.message : 'Unable to connect to CALORIQ API server.');
    } finally {
      setLoading(false);
    }
  }, []);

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
      await Promise.all([refreshWeights(), refreshTodayFoods()]);
    },
    [refreshWeights, refreshTodayFoods]
  );

  const switchGoal = useCallback(
    async (goal: GoalType) => {
      const res = await api.setGoal(goal);
      setProfile(res.profile);
      setSettings(res.settings);
      setSummary(res.summary);
      await refreshTodayFoods();
      toast('Active goal updated & targets recalculated.');
    },
    [refreshTodayFoods, toast]
  );

  const updateSettings = useCallback(
    async (patch: Partial<Omit<UserSettings, 'id' | 'updated_at'>>) => {
      const res = await api.updateSettings(patch);
      setSettings(res.settings);
      if (res.summary) setSummary(res.summary);
      await refreshTodayFoods();
    },
    [refreshTodayFoods]
  );

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        loading,
        error,
        connectionStatus,
        profileExists,
        profile,
        settings,
        summary,
        weights,
        todayFoods,
        activityMeta,
        refreshAll,
        checkConnection,
        refreshWeights,
        refreshTodayFoods,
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
