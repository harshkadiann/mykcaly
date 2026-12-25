import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { API_CONFIGURED_LABEL, errorKindLabel } from './lib/api';
import { BRAND_NAME, BRAND_NAME_ACCENT, BRAND_NAME_LEAD } from './lib/brand';
import { BrandMark, Layout } from './components/Layout';
import { Button } from './components/ui';
import { WelcomePage } from './pages/WelcomePage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { CalculatorPage } from './pages/CalculatorPage';
import { MacroPage } from './pages/MacroPage';
import { WeightTrackerPage } from './pages/WeightTrackerPage';
import { FoodTrackerPage } from './pages/FoodTrackerPage';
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
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F9FF] text-[#64748B] gap-4 px-6 text-center">
        <div className="animate-pulse">
          <BrandMark className="h-12 w-12 rounded-2xl" />
        </div>
        <div className="space-y-1">
          <div className="font-brand text-lg font-extrabold tracking-[0.06em]">
            <span className="text-[#0B1F44]">{BRAND_NAME_LEAD}</span>
            <span className="text-[#2563EB]">{BRAND_NAME_ACCENT}</span>
          </div>
          <p className="text-sm font-semibold tracking-wide text-[#0B1F44]">{loadingStatus}</p>
          <p className="text-xs text-[#64748B]">
            First connection after sleep on free-tier hosting can take up to 30 seconds.
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F9FF] p-6">
        <div className="max-w-lg w-full rounded-2xl border border-[#E2E8F0] bg-white shadow-card p-6 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#F59E0B]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-3 py-0.5 text-[11px] font-semibold text-[#B45309]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
              API Status: {connectionStatus === 'loading' ? 'Checking...' : 'Disconnected'}
            </span>
            {errorDetail && (
              <span className="inline-flex items-center rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                {errorKindLabel(errorDetail.kind)}
                {errorDetail.status > 0 ? ` (${errorDetail.status})` : ''}
              </span>
            )}
          </div>
          <h2 className="text-lg font-bold text-[#0B1F44]">Unable to Reach {BRAND_NAME} API</h2>
          <p className="text-sm text-[#64748B] leading-relaxed">{error}</p>

          <div className="rounded-xl border border-[#DBEAFE] bg-[#F5F9FF] p-4 text-left text-xs text-[#172B4D] space-y-2.5">
            <div>
              <p className="font-semibold text-[#0B1F44]">Configured Backend Base URL</p>
              <code className="mt-1 block break-all rounded bg-white border border-[#E2E8F0] px-2.5 py-1.5 text-[#2563EB]">
                {API_CONFIGURED_LABEL}
              </code>
            </div>
            {errorDetail?.url && (
              <div>
                <p className="font-semibold text-[#0B1F44]">Request Tested</p>
                <code className="mt-1 block break-all rounded bg-white border border-[#E2E8F0] px-2.5 py-1.5 text-[#64748B]">
                  {errorDetail.url}
                </code>
              </div>
            )}
            {errorDetail?.hint && (
              <p className="text-[11px] text-[#64748B] leading-relaxed pt-0.5">
                <strong className="text-[#0B1F44]">Suggested Fix:</strong> {errorDetail.hint}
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
          <h2 className="text-2xl font-bold text-[#0B1F44]">Complete Your Profile First</h2>
          <p className="text-sm text-[#64748B]">
            Enter your age, sex, height, weight, and activity level so {BRAND_NAME} can calculate your
            personalized metabolic targets.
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
      case 'weights':
        return <WeightTrackerPage />;
      case 'foods':
        return <FoodTrackerPage />;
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
