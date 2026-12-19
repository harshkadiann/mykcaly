import React from 'react';
import { AlertTriangle, Flame, RefreshCw } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { API_BASE_URL, API_CONFIGURED_LABEL } from './lib/api';
import { Layout } from './components/Layout';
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
  const { route, loading, error, connectionStatus, profileExists, navigate, refreshAll } = useApp();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F9FF] text-[#64748B] gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE] shadow-card animate-pulse">
          <Flame className="h-6 w-6 text-[#2563EB]" />
        </div>
        <p className="text-sm font-semibold tracking-wide text-[#0B1F44]">
          Connecting to CALORIQ API...
        </p>
      </div>
    );
  }

  if (error) {
    const missingProdEnv = !API_BASE_URL && !import.meta.env.DEV;
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F9FF] p-6">
        <div className="max-w-lg w-full rounded-2xl border border-[#E2E8F0] bg-white shadow-card p-6 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#F59E0B]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-3 py-0.5 text-[11px] font-semibold text-[#B45309]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
            API Status: {connectionStatus === 'loading' ? 'Checking...' : 'Disconnected'}
          </div>
          <h2 className="text-lg font-bold text-[#0B1F44]">Unable to Reach Backend API</h2>
          <p className="text-sm text-[#64748B] leading-relaxed">{error}</p>
          <div className="rounded-xl border border-[#DBEAFE] bg-[#F5F9FF] p-3.5 text-left text-xs text-[#172B4D] space-y-1.5">
            <p className="font-semibold text-[#0B1F44]">Configured Backend Endpoint</p>
            <code className="block break-all rounded bg-white border border-[#E2E8F0] px-2.5 py-1.5 text-[#2563EB]">
              {API_CONFIGURED_LABEL}
            </code>
            {missingProdEnv && (
              <p className="text-[11px] text-[#64748B] leading-relaxed pt-1">
                No <code className="text-[#2563EB]">VITE_API_BASE_URL</code> environment variable
                was provided at build time. Configure it on your frontend host to point to your
                deployed FastAPI backend (e.g. Render) and redeploy.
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
            Enter your age, sex, height, weight, and activity level so CALORIQ can calculate your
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
