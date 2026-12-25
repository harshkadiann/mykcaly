import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { API_CONFIGURED_LABEL, errorKindLabel } from './lib/api';
import { BRAND_NAME, BRAND_NAME_ACCENT, BRAND_NAME_LEAD } from './lib/brand';
import { BrandMark, Layout } from './components/Layout';
import { Button, Skeleton } from './components/ui';
import { WelcomePage } from './pages/WelcomePage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { CalculatorPage } from './pages/CalculatorPage';
import { MacroPage } from './pages/MacroPage';
import { ActivityPage } from './pages/ActivityPage';
import { WeightTrackerPage } from './pages/WeightTrackerPage';
import { FoodTrackerPage } from './pages/FoodTrackerPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

const AppContent: React.FC = () => {
  const {
    route,
    loading,
    loadingStatus,
    error,
    errorDetail,
    connectionStatus,
    profileExists,
    navigate,
    refreshAll,
  } = useApp();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] text-[#64748B] px-6">
        <div className="w-full max-w-sm rounded-[18px] border border-[#E8EDF5] bg-white p-8 shadow-card text-center space-y-5">
          <div className="mx-auto inline-flex animate-pulse">
            <BrandMark className="h-11 w-11 rounded-[13px]" />
          </div>
          <div className="space-y-1.5">
            <div className="font-brand text-lg font-extrabold tracking-[0.06em]">
              <span className="text-[#102A56]">{BRAND_NAME_LEAD}</span>
              <span className="text-[#2563EB]">{BRAND_NAME_ACCENT}</span>
            </div>
            <p className="text-xs font-medium text-[#172033]">{loadingStatus}</p>
            <p className="text-[11px] text-[#64748B]">
              First connection after sleep on free-tier hosting may take up to 30 seconds.
            </p>
          </div>
          <div className="space-y-2 pt-1">
            <Skeleton className="h-2.5 w-full" />
            <Skeleton className="h-2.5 w-3/4 mx-auto" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-6">
        <div className="max-w-lg w-full rounded-[18px] border border-[#E8EDF5] bg-white shadow-card p-6 sm:p-8 text-center space-y-4">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-[12px] bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3 py-0.5 text-[11px] font-medium text-[#B45309]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
              API Status: {connectionStatus === 'loading' ? 'Checking...' : 'Disconnected'}
            </span>
            {errorDetail && (
              <span className="inline-flex items-center rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-0.5 text-[11px] font-medium text-[#2563EB]">
                {errorKindLabel(errorDetail.kind)}
                {errorDetail.status > 0 ? ` (${errorDetail.status})` : ''}
              </span>
            )}
          </div>
          <h2 className="text-lg font-semibold tracking-[-0.015em] text-[#102A56]">
            Unable to Reach {BRAND_NAME} API
          </h2>
          <p className="text-sm text-[#64748B] leading-relaxed">{error}</p>

          <div className="rounded-[12px] border border-[#E8EDF5] bg-[#F8FAFC] p-4 text-left text-xs text-[#172033] space-y-2.5">
            <div>
              <p className="font-medium text-[#102A56]">Configured Backend Base URL</p>
              <code className="mt-1 block break-all rounded-[8px] bg-white border border-[#E8EDF5] px-2.5 py-1.5 text-[#2563EB]">
                {API_CONFIGURED_LABEL}
              </code>
            </div>
            {errorDetail?.url && (
              <div>
                <p className="font-medium text-[#102A56]">Request Tested</p>
                <code className="mt-1 block break-all rounded-[8px] bg-white border border-[#E8EDF5] px-2.5 py-1.5 text-[#64748B]">
                  {errorDetail.url}
                </code>
              </div>
            )}
            {errorDetail?.hint && (
              <p className="text-[11px] text-[#64748B] leading-relaxed pt-0.5">
                <strong className="text-[#102A56]">Suggested Fix:</strong> {errorDetail.hint}
              </p>
            )}
          </div>

          <Button onClick={() => void refreshAll()} className="w-full">
            <RefreshCw className="h-4 w-4" />
            Retry Connection
          </Button>
        </div>
      </div>
    );
  }

  if (route === 'welcome') {
    return <WelcomePage />;
  }

  if (!profileExists && route !== 'onboarding') {
    return (
      <Layout>
        <div className="max-w-lg mx-auto py-16 text-center space-y-4">
          <h2 className="text-xl font-semibold tracking-[-0.015em] text-[#102A56]">
            Complete Your Profile First
          </h2>
          <p className="text-sm text-[#64748B]">
            Enter your age, sex, height, weight, and activity level so {BRAND_NAME} can calculate
            your personalized metabolic targets.
          </p>
          <Button onClick={() => navigate('onboarding')}>Start Profile Setup</Button>
        </div>
      </Layout>
    );
  }

  const renderPage = () => {
    switch (route) {
      case 'onboarding':
        return <OnboardingPage />;
      case 'dashboard':
        return <DashboardPage />;
      case 'calculator':
        return <CalculatorPage />;
      case 'macros':
        return <MacroPage />;
      case 'activity':
        return <ActivityPage />;
      case 'weights':
        return <WeightTrackerPage />;
      case 'foods':
        return <FoodTrackerPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return <Layout>{renderPage()}</Layout>;
};

export function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
