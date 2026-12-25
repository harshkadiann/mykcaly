import React, { useState } from 'react';
import {
  Activity,
  Calculator,
  LayoutDashboard,
  LineChart,
  Menu,
  PieChart,
  Settings,
  UserCircle2,
  Utensils,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND_NAME, BRAND_NAME_ACCENT, BRAND_NAME_LEAD, BRAND_TAGLINE } from '../lib/brand';
import { goalLabel } from '../lib/format';
import type { PageRoute } from '../types';
import { Badge, ToastContainer } from './ui';

interface NavItem {
  route: PageRoute;
  label: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  { route: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
  { route: 'calculator', label: 'Calorie Engine', icon: <Calculator className="h-4 w-4" /> },
  { route: 'macros', label: 'Macro Planner', icon: <PieChart className="h-4 w-4" /> },
  { route: 'weights', label: 'Weight Tracker', icon: <LineChart className="h-4 w-4" /> },
  { route: 'foods', label: 'Food Log', icon: <Utensils className="h-4 w-4" /> },
  { route: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
];

export const BrandMark: React.FC<{ className?: string }> = ({ className = 'h-9 w-9' }) => (
  <span
    className={`relative inline-flex shrink-0 items-center justify-center rounded-xl bg-[#2563EB] shadow-blue-btn ${className}`}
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
      className={`${compact ? 'h-8 w-8 rounded-lg' : 'h-9 w-9 rounded-xl'} transition-transform group-hover:scale-105`}
    />
    <div className="leading-none">
      <div
        className={`font-brand font-extrabold tracking-[0.06em] ${
          compact ? 'text-[14px]' : 'text-[16px]'
        }`}
      >
        <span className="text-[#0B1F44]">{BRAND_NAME_LEAD}</span>
        <span className="text-[#2563EB]">{BRAND_NAME_ACCENT}</span>
      </div>
      {!compact && (
        <div className="mt-0.5 text-[9.5px] font-semibold tracking-[0.12em] text-[#64748B] uppercase">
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
    toasts,
    dismissToast,
    toast,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleUnits = async () => {
    const next = settings.unit_system === 'metric' ? 'imperial' : 'metric';
    await updateSettings({ unit_system: next });
    toast(
      `Switched display units to ${next === 'metric' ? 'Metric (kg, cm)' : 'Imperial (lb, ft/in)'}.`,
      'info'
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F5F9FF] text-[#172B4D]">
      {/* Desktop White Navigation Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E2E8F0] bg-white z-30">
        <div className="flex h-16 items-center px-5 border-b border-[#E2E8F0]">
          <BrandLogo onClick={() => navigate('dashboard')} />
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = route === item.route;
            return (
              <button
                key={item.route}
                onClick={() => navigate(item.route)}
                className={`relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 cursor-pointer ${
                  active
                    ? 'bg-[#EFF6FF] text-[#2563EB] font-semibold'
                    : 'text-[#64748B] hover:bg-[#F5F9FF] hover:text-[#0B1F44]'
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#2563EB]" />
                )}
                <span className={active ? 'text-[#2563EB]' : 'text-[#94A3B8]'}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E8F0] space-y-3">
          {summary && (
            <div className="rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] p-3.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#172B4D]">
                <span className="flex items-center gap-1.5 text-[#2563EB]">
                  <Activity className="h-3.5 w-3.5" />
                  Daily Target
                </span>
                <Badge tone="blue">{goalLabel(summary.selected_goal)}</Badge>
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-xl font-bold text-[#0B1F44] tabular-nums">
                  {summary.recommended_calories.toLocaleString()}
                </span>
                <span className="text-xs font-medium text-[#64748B]">kcal</span>
              </div>
              <p className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                TDEE {summary.energy.tdee.toLocaleString()} · BMR {summary.bmr.toLocaleString()}
              </p>
            </div>
          )}

          <button
            onClick={() => navigate('onboarding')}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs text-[#64748B] hover:bg-[#F5F9FF] hover:text-[#0B1F44] transition-colors cursor-pointer"
          >
            <UserCircle2 className="h-4 w-4 text-[#2563EB] shrink-0" />
            <div className="truncate">
              <div className="font-semibold text-[#0B1F44] truncate">
                {profile?.name || 'Profile'}
              </div>
              <div className="text-[11px] text-[#64748B]">Edit profile & inputs</div>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-[#0B1F44]/25 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex h-full w-72 max-w-[82vw] flex-col bg-white border-r border-[#E2E8F0] shadow-xl">
            <div className="flex h-16 items-center justify-between px-5 border-b border-[#E2E8F0]">
              <BrandLogo
                onClick={() => {
                  navigate('dashboard');
                  setMobileOpen(false);
                }}
              />
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB] cursor-pointer"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const active = route === item.route;
                return (
                  <button
                    key={item.route}
                    onClick={() => {
                      navigate(item.route);
                      setMobileOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-[#EFF6FF] text-[#2563EB] font-semibold'
                        : 'text-[#64748B] hover:bg-[#F5F9FF] hover:text-[#0B1F44]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <button
                onClick={() => {
                  navigate('onboarding');
                  setMobileOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#64748B] hover:bg-[#F5F9FF] hover:text-[#0B1F44] cursor-pointer"
              >
                <UserCircle2 className="h-4 w-4 text-[#2563EB]" />
                <span>Edit Profile</span>
              </button>
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <BrandLogo compact onClick={() => navigate('dashboard')} />
            </div>
            <div className="hidden lg:flex items-center gap-2 text-xs text-[#64748B]">
              <button
                type="button"
                onClick={() => void checkConnection()}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                  connectionStatus === 'connected'
                    ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#16A34A]'
                    : connectionStatus === 'loading'
                      ? 'border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB]'
                      : 'border-[#FCD34D] bg-[#FFFBEB] text-[#B45309]'
                }`}
                title="Click to re-check backend /health status"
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
                  ? 'Connected'
                  : connectionStatus === 'loading'
                    ? 'Checking...'
                    : 'Disconnected'}
              </button>
              <span className="text-[#CBD5E1]">·</span>
              <span className="font-semibold text-[#172B4D]">Mifflin-St Jeor Engine</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {summary && (
              <Badge tone="blue" className="hidden sm:inline-flex">
                {goalLabel(summary.selected_goal)} · {summary.recommended_calories.toLocaleString()} kcal
              </Badge>
            )}
            <button
              onClick={toggleUnits}
              className="rounded-xl border border-[#BFDBFE] bg-white px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
              title="Toggle Metric / Imperial units"
            >
              {settings.unit_system === 'metric' ? 'kg · cm' : 'lb · ft'}
            </button>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-12">
          <div key={route} className="animate-fade-in">
            {children}
          </div>
          <footer className="mt-10 pt-5 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#64748B]">
            <span className="font-brand font-bold tracking-[0.06em]">
              <span className="text-[#0B1F44]">{BRAND_NAME_LEAD}</span>
              <span className="text-[#2563EB]">{BRAND_NAME_ACCENT}</span>
              <span className="ml-2 font-sans font-normal tracking-normal text-[#64748B]">
                · {BRAND_TAGLINE}
              </span>
            </span>
            <span>Educational metabolic estimates, not medical advice.</span>
          </footer>
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-[#E2E8F0] bg-white/95 backdrop-blur-md py-1.5 px-1 lg:hidden shadow-[0_-2px_12px_rgba(11,31,68,0.05)]">
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const active = route === item.route;
          return (
            <button
              key={item.route}
              onClick={() => navigate(item.route)}
              className={`flex flex-col items-center gap-1 rounded-xl px-2.5 py-1.5 text-[10px] font-semibold cursor-pointer transition-colors ${
                active ? 'text-[#2563EB] bg-[#EFF6FF]' : 'text-[#64748B]'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      <ToastContainer toasts={toasts} dismiss={dismissToast} />
    </div>
  );
};
