import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Calculator,
  ChevronDown,
  LayoutGrid,
  Menu,
  PieChart,
  Plus,
  Scale,
  Search,
  Settings,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND_NAME, BRAND_NAME_ACCENT, BRAND_NAME_LEAD, BRAND_TAGLINE } from '../lib/brand';
import { goalLabel } from '../lib/format';
import type { PageRoute } from '../types';
import { ToastContainer } from './ui';

interface NavItem {
  route: PageRoute;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
  description: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    route: 'dashboard',
    label: 'Overview',
    shortLabel: 'Overview',
    icon: <LayoutGrid className="h-[17px] w-[17px]" strokeWidth={1.75} />,
    description: 'Daily targets, nutrition & progress snapshot',
  },
  {
    route: 'calculator',
    label: 'Calorie Calculator',
    shortLabel: 'Calculator',
    icon: <Calculator className="h-[17px] w-[17px]" strokeWidth={1.75} />,
    description: 'BMR, TDEE & deficit/surplus engine',
  },
  {
    route: 'foods',
    label: 'Food Journal',
    shortLabel: 'Journal',
    icon: <BookOpen className="h-[17px] w-[17px]" strokeWidth={1.75} />,
    description: 'Log breakfast, lunch, dinner & snacks',
  },
  {
    route: 'activity',
    label: 'Activity',
    shortLabel: 'Activity',
    icon: <Activity className="h-[17px] w-[17px]" strokeWidth={1.75} />,
    description: 'Exercise burn, steps, workouts & sleep',
  },
  {
    route: 'weights',
    label: 'Weight Progress',
    shortLabel: 'Weight',
    icon: <Scale className="h-[17px] w-[17px]" strokeWidth={1.75} />,
    description: 'Weigh-ins, moving average & goal tracking',
  },
  {
    route: 'analytics',
    label: 'Analytics',
    shortLabel: 'Analytics',
    icon: <BarChart3 className="h-[17px] w-[17px]" strokeWidth={1.75} />,
    description: '7D, 30D, 90D & all-time trends',
  },
  {
    route: 'settings',
    label: 'Settings',
    shortLabel: 'Settings',
    icon: <Settings className="h-[17px] w-[17px]" strokeWidth={1.75} />,
    description: 'Units, backup export & methodology',
  },
];

const ROUTE_TITLES: Record<PageRoute, { title: string; subtitle: string }> = {
  welcome: { title: 'Welcome', subtitle: 'Personal Calorie Intelligence' },
  onboarding: { title: 'Profile Setup', subtitle: 'Baseline metrics & metabolic inputs' },
  dashboard: { title: 'Overview', subtitle: 'Daily energy, nutrition & progress' },
  calculator: { title: 'Calorie Calculator', subtitle: 'Mifflin-St Jeor energy targets' },
  macros: { title: 'Macro Planner', subtitle: 'Protein, carbs & fat allocation' },
  activity: { title: 'Activity', subtitle: 'Exercise expenditure & daily habits' },
  weights: { title: 'Weight Progress', subtitle: 'Weigh-in history & goal velocity' },
  foods: { title: 'Food Journal', subtitle: 'Track daily meals & macros' },
  analytics: { title: 'Analytics', subtitle: 'Multi-range health intelligence' },
  settings: { title: 'Settings', subtitle: 'Units, data & methodology' },
};

export const BrandMark: React.FC<{ className?: string }> = ({ className = 'h-8 w-8' }) => (
  <span
    className={`relative inline-flex shrink-0 items-center justify-center rounded-[10px] bg-[#2563EB] shadow-blue-btn ${className}`}
    aria-hidden="true"
  >
    <svg viewBox="0 0 64 64" fill="none" className="h-[72%] w-[72%]">
      <path
        d="M41.5 23.5C41.5 19.91 37.39 17 32 17C26.61 17 22.5 19.91 22.5 23.5C22.5 27.2 26.1 29.05 32 30.45C37.9 31.85 41.5 33.8 41.5 37.75C41.5 41.76 37.25 45 32 45C26.75 45 22.5 41.98 22.5 38.25"
        stroke="#FFFFFF"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="44" cy="18" r="3" fill="#DBEAFE" />
    </svg>
  </span>
);

export const BrandLogo: React.FC<{ onClick?: () => void; compact?: boolean }> = ({
  onClick,
  compact = false,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center gap-2.5 text-left cursor-pointer group focus:outline-none"
    aria-label={BRAND_NAME}
  >
    <BrandMark
      className={`${compact ? 'h-7 w-7 rounded-[8px]' : 'h-8 w-8 rounded-[10px]'} transition-transform group-hover:scale-[1.03]`}
    />
    <div className="leading-none">
      <div
        className={`font-brand font-extrabold tracking-[0.06em] ${
          compact ? 'text-[13.5px]' : 'text-[15px]'
        }`}
      >
        <span className="text-[#102A56]">{BRAND_NAME_LEAD}</span>
        <span className="text-[#2563EB]">{BRAND_NAME_ACCENT}</span>
      </div>
      {!compact && (
        <div className="mt-0.5 text-[9.5px] font-medium tracking-[0.08em] text-[#64748B] uppercase">
          {BRAND_TAGLINE}
        </div>
      )}
    </div>
  </button>
);

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    route,
    navigate,
    profile,
    summary,
    settings,
    connectionStatus,
    checkConnection,
    updateSettings,
    requestQuickAddFood,
    toasts,
    dismissToast,
    toast,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const formattedDate = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, []);

  const currentMeta = ROUTE_TITLES[route] || ROUTE_TITLES.dashboard;

  const initials = useMemo(() => {
    const name = (profile?.name || 'S').trim();
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  }, [profile?.name]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    } else {
      setSearchQuery('');
    }
  }, [searchOpen]);

  const jumpTargets = useMemo(() => {
    const all = [
      ...NAV_ITEMS.map((item) => ({
        id: item.route,
        label: item.label,
        description: item.description,
        icon: item.icon,
        action: () => navigate(item.route),
      })),
      {
        id: 'macros' as const,
        label: 'Macro Planner',
        description: 'Adjust protein g/kg and custom macro ratios',
        icon: <PieChart className="h-[17px] w-[17px]" strokeWidth={1.75} />,
        action: () => navigate('macros'),
      },
      {
        id: 'onboarding' as const,
        label: 'Edit Profile',
        description: 'Update age, height, weight, and goal',
        icon: <User className="h-[17px] w-[17px]" strokeWidth={1.75} />,
        action: () => navigate('onboarding'),
      },
      {
        id: 'quick-food' as const,
        label: 'Add Food Entry',
        description: 'Open the Food Journal logger modal',
        icon: <Plus className="h-[17px] w-[17px]" strokeWidth={1.75} />,
        action: () => requestQuickAddFood('breakfast'),
      },
    ];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
    );
  }, [navigate, requestQuickAddFood, searchQuery]);

  const toggleUnits = async () => {
    const next = settings.unit_system === 'metric' ? 'imperial' : 'metric';
    await updateSettings({ unit_system: next });
    toast(
      `Units switched to ${next === 'metric' ? 'Metric (kg, cm)' : 'Imperial (lb, ft/in)'}.`,
      'info'
    );
  };

  const isNavActive = (itemRoute: PageRoute) => {
    if (itemRoute === 'calculator' && route === 'macros') return true;
    return route === itemRoute;
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-[#172033]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-[248px] lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E8EDF5] bg-white z-30">
        <div className="flex h-16 items-center px-5 border-b border-[#E8EDF5]">
          <BrandLogo onClick={() => navigate('dashboard')} />
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          <div className="px-3 pb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-[#94A3B8]">
            Platform
          </div>
          {NAV_ITEMS.slice(0, 6).map((item) => {
            const active = isNavActive(item.route);
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => navigate(item.route)}
                className={`relative flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-[13.5px] transition-all duration-150 cursor-pointer ${
                  active
                    ? 'bg-[#EFF6FF] text-[#2563EB] font-medium'
                    : 'text-[#64748B] font-medium hover:bg-[#F8FAFC] hover:text-[#102A56]'
                }`}
              >
                <span className={active ? 'text-[#2563EB]' : 'text-[#94A3B8]'}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="px-3 pt-5 pb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-[#94A3B8]">
            Preferences
          </div>
          {NAV_ITEMS.slice(6).map((item) => {
            const active = isNavActive(item.route);
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => navigate(item.route)}
                className={`relative flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-[13.5px] transition-all duration-150 cursor-pointer ${
                  active
                    ? 'bg-[#EFF6FF] text-[#2563EB] font-medium'
                    : 'text-[#64748B] font-medium hover:bg-[#F8FAFC] hover:text-[#102A56]'
                }`}
              >
                <span className={active ? 'text-[#2563EB]' : 'text-[#94A3B8]'}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Sidebar Daily Summary */}
        <div className="p-4 border-t border-[#E8EDF5] space-y-3">
          {summary && (
            <button
              type="button"
              onClick={() => navigate('calculator')}
              className="w-full rounded-[14px] border border-[#E8EDF5] bg-[#F8FAFC] p-3.5 text-left hover:border-[#BFDBFE] hover:bg-[#EFF6FF]/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-[#64748B]">
                <span>Daily Target</span>
                <span className="text-[#2563EB] font-medium">
                  {goalLabel(summary.selected_goal)}
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="text-lg font-semibold tracking-[-0.02em] text-[#102A56] tabular-nums">
                  {summary.recommended_calories.toLocaleString()}
                </span>
                <span className="text-[11px] text-[#64748B]">kcal</span>
              </div>
              <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                TDEE {summary.energy.tdee.toLocaleString()} · BMR {summary.bmr.toLocaleString()}
              </p>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-[#102A56]/30 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex h-full w-72 max-w-[84vw] flex-col bg-white border-r border-[#E8EDF5] shadow-popover">
            <div className="flex h-16 items-center justify-between px-5 border-b border-[#E8EDF5]">
              <BrandLogo
                onClick={() => {
                  navigate('dashboard');
                  setMobileOpen(false);
                }}
              />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-[10px] p-1.5 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#102A56] cursor-pointer"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const active = isNavActive(item.route);
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => {
                      navigate(item.route);
                      setMobileOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-[10px] px-3.5 py-2.5 text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-[#EFF6FF] text-[#2563EB]'
                        : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#102A56]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  navigate('macros');
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-[10px] px-3.5 py-2.5 text-sm font-medium cursor-pointer ${
                  route === 'macros'
                    ? 'bg-[#EFF6FF] text-[#2563EB]'
                    : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#102A56]'
                }`}
              >
                <PieChart className="h-[17px] w-[17px]" strokeWidth={1.75} />
                <span>Macro Planner</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigate('onboarding');
                  setMobileOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-[10px] px-3.5 py-2.5 text-sm font-medium text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#102A56] cursor-pointer"
              >
                <User className="h-[17px] w-[17px]" strokeWidth={1.75} />
                <span>Edit Profile</span>
              </button>
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col lg:pl-[248px] min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#E8EDF5] bg-white/90 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-[10px] p-2 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#102A56] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <BrandLogo compact onClick={() => navigate('dashboard')} />
            </div>
            <div className="hidden lg:flex items-center gap-3 min-w-0">
              <h1 className="text-[17px] font-semibold tracking-[-0.015em] text-[#102A56] truncate">
                {currentMeta.title}
              </h1>
              <span className="h-4 w-px bg-[#E8EDF5]" aria-hidden="true" />
              <span className="text-xs font-medium text-[#64748B] whitespace-nowrap">
                {formattedDate}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Search / Quick Jump */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden md:inline-flex items-center gap-2 rounded-[10px] border border-[#E8EDF5] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#64748B] hover:border-[#CBD5E1] hover:text-[#102A56] transition-colors cursor-pointer"
              aria-label="Search or jump to page"
            >
              <Search className="h-3.5 w-3.5 text-[#94A3B8]" />
              <span>Quick jump...</span>
              <kbd className="ml-2 rounded border border-[#E8EDF5] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#94A3B8]">
                ⌘K
              </kbd>
            </button>

            {/* Quick Log Food Action */}
            {profile && (
              <button
                type="button"
                onClick={() => requestQuickAddFood('breakfast')}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white shadow-blue-btn hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Log Food</span>
              </button>
            )}

            {/* Backend Connection Status */}
            <button
              type="button"
              onClick={() => void checkConnection()}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                connectionStatus === 'connected'
                  ? 'border-[#DCFCE7] bg-[#F0FDF4] text-[#16A34A]'
                  : connectionStatus === 'loading'
                    ? 'border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB]'
                    : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
              }`}
              title="Click to re-check backend /health connection"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  connectionStatus === 'connected'
                    ? 'bg-[#16A34A]'
                    : connectionStatus === 'loading'
                      ? 'bg-[#2563EB] animate-pulse'
                      : 'bg-[#F59E0B]'
                }`}
              />
              {connectionStatus === 'connected'
                ? 'Live'
                : connectionStatus === 'loading'
                  ? 'Checking'
                  : 'Offline'}
            </button>

            {/* User Profile Menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="inline-flex items-center gap-2 rounded-[10px] border border-[#E8EDF5] bg-white px-2 py-1 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                aria-expanded={profileMenuOpen}
                aria-label="User profile menu"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#EFF6FF] text-[11px] font-semibold text-[#2563EB]">
                  {initials}
                </span>
                <span className="hidden xl:block max-w-[100px] truncate text-xs font-medium text-[#102A56]">
                  {profile?.name || 'Profile'}
                </span>
                <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-[#94A3B8]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-[14px] border border-[#E8EDF5] bg-white p-1.5 shadow-popover animate-modal-in z-40">
                  <div className="px-3 py-2.5 border-b border-[#E8EDF5] mb-1">
                    <p className="text-sm font-semibold text-[#102A56] truncate">
                      {profile?.name || 'Your Profile'}
                    </p>
                    <p className="text-xs text-[#64748B] truncate">
                      {summary
                        ? `${goalLabel(summary.selected_goal)} · ${summary.recommended_calories.toLocaleString()} kcal/day`
                        : 'Configure your profile'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('onboarding');
                      setProfileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-xs font-medium text-[#172033] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <User className="h-3.5 w-3.5 text-[#64748B]" />
                    Edit Profile & Goals
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('macros');
                      setProfileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-xs font-medium text-[#172033] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <PieChart className="h-3.5 w-3.5 text-[#64748B]" />
                    Macro Planner
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void toggleUnits();
                      setProfileMenuOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-[10px] px-3 py-2 text-xs font-medium text-[#172033] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <span>Display Units</span>
                    <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                      {settings.unit_system === 'metric' ? 'kg · cm' : 'lb · ft'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('settings');
                      setProfileMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-xs font-medium text-[#172033] hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <Settings className="h-3.5 w-3.5 text-[#64748B]" />
                    Settings & Data
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Canvas */}
        <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-24 lg:pb-10">
          <div className="lg:hidden mb-5">
            <h1 className="text-xl font-semibold tracking-[-0.015em] text-[#102A56]">
              {currentMeta.title}
            </h1>
            <p className="text-xs text-[#64748B] mt-0.5">{formattedDate}</p>
          </div>
          <div key={route} className="animate-fade-in">
            {children}
          </div>
          <footer className="mt-12 pt-5 border-t border-[#E8EDF5] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span className="font-brand font-bold tracking-[0.06em]">
              <span className="text-[#102A56]">{BRAND_NAME_LEAD}</span>
              <span className="text-[#2563EB]">{BRAND_NAME_ACCENT}</span>
              <span className="ml-2 font-sans font-normal tracking-normal text-[#64748B]">
                · {BRAND_TAGLINE}
              </span>
            </span>
            <span>Educational metabolic estimates, not medical advice.</span>
          </footer>
        </main>
      </div>

      {/* Responsive Web Bottom Navigation (mobile browser < lg) */}
      <nav
        className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-[#E8EDF5] bg-white/95 backdrop-blur-md py-1.5 px-1 lg:hidden"
        aria-label="Mobile navigation"
      >
        {[NAV_ITEMS[0], NAV_ITEMS[2], NAV_ITEMS[3], NAV_ITEMS[4], NAV_ITEMS[5]].map((item) => {
          const active = isNavActive(item.route);
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => navigate(item.route)}
              className={`flex flex-col items-center gap-1 rounded-[10px] px-2.5 py-1.5 text-[10px] font-medium cursor-pointer transition-colors ${
                active ? 'text-[#2563EB] bg-[#EFF6FF]' : 'text-[#64748B]'
              }`}
            >
              {item.icon}
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Quick Jump Command Modal (Cmd/Ctrl+K) */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick navigation"
        >
          <div
            className="absolute inset-0 bg-[#102A56]/25 backdrop-blur-[2px]"
            onClick={() => setSearchOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-[16px] border border-[#E8EDF5] bg-white shadow-popover overflow-hidden animate-modal-in">
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#E8EDF5]">
              <Search className="h-4 w-4 text-[#94A3B8] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to a page or action..."
                className="w-full bg-transparent text-sm text-[#102A56] placeholder-[#94A3B8] outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded px-1.5 py-0.5 text-[10px] font-medium text-[#64748B] border border-[#E8EDF5] cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-1.5">
              {jumpTargets.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    item.action();
                    setSearchOpen(false);
                  }}
                  className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left hover:bg-[#EFF6FF] transition-colors cursor-pointer group"
                >
                  <span className="text-[#94A3B8] group-hover:text-[#2563EB]">{item.icon}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#102A56]">{item.label}</p>
                    <p className="text-xs text-[#64748B] truncate">{item.description}</p>
                  </div>
                </button>
              ))}
              {jumpTargets.length === 0 && (
                <p className="px-4 py-6 text-center text-xs text-[#64748B]">
                  No matching pages or actions.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} dismiss={dismissToast} />
    </div>
  );
};
