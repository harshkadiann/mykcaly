import React from 'react';
import {
  Activity,
  ArrowRight,
  Flame,
  LineChart,
  PieChart,
  ShieldCheck,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from '../components/Layout';
import { Badge, Button, Card } from '../components/ui';

export const WelcomePage: React.FC = () => {
  const { navigate, profileExists, summary } = useApp();

  const features = [
    {
      icon: <Flame className="h-5 w-5 text-[#2563EB]" />,
      title: 'Mifflin-St Jeor Engine',
      desc: 'Accurate BMR separated from non-exercise activity and weekly workout burn — zero double-counting.',
    },
    {
      icon: <PieChart className="h-5 w-5 text-[#2563EB]" />,
      title: 'Precision Macro Targets',
      desc: 'Weight-based protein or custom ratio splits reconciled accurately to your daily calorie budget.',
    },
    {
      icon: <LineChart className="h-5 w-5 text-[#2563EB]" />,
      title: 'Weight Trend Analytics',
      desc: 'Track daily or weekly weigh-ins against your goal weight with blue gradient trend curves.',
    },
    {
      icon: <Utensils className="h-5 w-5 text-[#2563EB]" />,
      title: 'Optional Daily Food Log',
      desc: 'Log meals with quick presets to monitor remaining calories, protein, carbs, and fats.',
    },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden bg-white text-[#172B4D]">
      <div className="pointer-events-none absolute inset-0 hero-grid opacity-90" />
      <div className="pointer-events-none absolute -top-36 left-1/2 -translate-x-1/2 h-[420px] w-[820px] rounded-full bg-[#DBEAFE]/60 blur-[100px]" />

      {/* Header */}
      <header className="relative z-10 border-b border-[#E2E8F0]/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <BrandLogo onClick={() => navigate('welcome')} />
          <div className="flex items-center gap-2.5">
            {profileExists && (
              <Button variant="secondary" size="sm" onClick={() => navigate('dashboard')}>
                Open Dashboard
              </Button>
            )}
            <Button size="sm" onClick={() => navigate('onboarding')}>
              {profileExists ? 'Edit Profile' : 'Get Started'}
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="relative z-10 mx-auto max-w-6xl px-6 pt-14 pb-20 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <Badge tone="blue" className="mb-6 px-3.5 py-1 text-xs">
            <Sparkles className="h-3.5 w-3.5" />
            Science-Grounded Metabolic Analytics
          </Badge>

          <h1 className="text-4xl font-bold tracking-tight text-[#0B1F44] sm:text-6xl leading-[1.08]">
            Precision Nutrition,
            <br />
            <span className="text-[#2563EB]">Built on Real Physiology.</span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-[#64748B] leading-relaxed max-w-2xl mx-auto">
            CALORIQ calculates your basal metabolic rate, true non-exercise TDEE, and personalized
            calorie & macronutrient targets for fat loss, maintenance, or lean muscle gain — with
            built-in safety checks and live progress tracking.
          </p>

          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button size="lg" onClick={() => navigate(profileExists ? 'dashboard' : 'onboarding')}>
              {profileExists ? 'Go to My Dashboard' : 'Start Profile Setup'}
              <ArrowRight className="h-4 w-4" />
            </Button>
            {profileExists && (
              <Button variant="secondary" size="lg" onClick={() => navigate('calculator')}>
                Open Calorie Engine
              </Button>
            )}
          </div>
        </div>

        {/* Formula Strip */}
        <div className="mt-16 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="p-5 bg-[#F5F9FF] border-[#DBEAFE]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              <Activity className="h-4 w-4" />
              Step 1 · Resting Burn
            </div>
            <p className="mt-2 text-sm font-bold text-[#0B1F44]">BMR (Mifflin-St Jeor)</p>
            <p className="mt-1.5 font-mono text-[11px] text-[#64748B] leading-relaxed">
              Male: 10W + 6.25H − 5A + 5
              <br />
              Female: 10W + 6.25H − 5A − 161
            </p>
          </Card>

          <Card className="p-5 bg-[#F5F9FF] border-[#DBEAFE]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              <Flame className="h-4 w-4" />
              Step 2 · True Daily Burn
            </div>
            <p className="mt-2 text-sm font-bold text-[#0B1F44]">Non-Exercise TDEE + Workouts</p>
            <p className="mt-1.5 font-mono text-[11px] text-[#64748B] leading-relaxed">
              (BMR × NEAT Multiplier) + (Weekly Exercise ÷ 7)
            </p>
          </Card>

          <Card className="p-5 bg-[#F5F9FF] border-[#DBEAFE]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#16A34A]">
              <ShieldCheck className="h-4 w-4" />
              Step 3 · Guardrailed Targets
            </div>
            <p className="mt-2 text-sm font-bold text-[#0B1F44]">Safe Deficit & Surplus Zones</p>
            <p className="mt-1.5 text-xs text-[#64748B] leading-relaxed">
              15–20% moderate deficit, exact maintenance, or 5–10% lean surplus with automatic safety
              alerts below BMR or clinical minimums.
            </p>
          </Card>
        </div>

        {/* Live Profile Teaser if exists */}
        {profileExists && summary && (
          <Card className="mt-6 p-6 border-[#BFDBFE] bg-[#EFF6FF] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                Active Profile Ready
              </p>
              <p className="mt-1 text-lg font-bold text-[#0B1F44] tabular-nums">
                BMR {summary.bmr.toLocaleString()} kcal · TDEE {summary.energy.tdee.toLocaleString()}{' '}
                kcal · Target {summary.recommended_calories.toLocaleString()} kcal/day
              </p>
            </div>
            <Button size="sm" onClick={() => navigate('dashboard')}>
              Resume Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Card>
        )}

        {/* Feature Grid */}
        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <Card key={f.title} className="p-5 hover:border-[#BFDBFE] hover:shadow-card-hover">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] border border-[#DBEAFE]">
                {f.icon}
              </div>
              <h3 className="mt-4 text-sm font-bold text-[#0B1F44]">{f.title}</h3>
              <p className="mt-1.5 text-xs text-[#64748B] leading-relaxed">{f.desc}</p>
            </Card>
          ))}
        </div>

        <p className="mt-12 text-center text-xs text-[#64748B]">
          CALORIQ provides educational metabolic estimates, not medical advice. Data is persisted
          locally in your SQLite database.
        </p>
      </main>
    </div>
  );
};
