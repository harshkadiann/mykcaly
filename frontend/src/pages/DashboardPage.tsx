import React from 'react';
import {
  Activity,
  ArrowRight,
  Beef,
  Droplets,
  Flame,
  Gauge,
  HeartPulse,
  Ruler,
  Scale,
  Target,
  TrendingUp,
  Wheat,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatNumber, goalLabel } from '../lib/format';
import { formatHeight, formatWeight, formatWeightDelta } from '../lib/units';
import { CalorieComparisonChart } from '../components/charts/CalorieComparisonChart';
import { MacroDonutChart } from '../components/charts/MacroDonutChart';
import { WeightProgressChart } from '../components/charts/WeightProgressChart';
import {
  Badge,
  Button,
  Card,
  MetricCard,
  ProgressBar,
  ProgressRing,
  SafetyAlertList,
  SectionHeader,
} from '../components/ui';

export const DashboardPage: React.FC = () => {
  const { profile, summary, settings, weights, todayFoods, navigate } = useApp();

  if (!profile || !summary) return null;

  const unit = settings.unit_system;
  const activeGoal = summary.goals[summary.selected_goal];
  const { macros, energy, bmi } = summary;

  const consumedKcal = todayFoods?.totals.calories ?? 0;
  const remainingKcal = summary.recommended_calories - consumedKcal;
  const consumedProtein = todayFoods?.totals.protein_g ?? 0;

  const bmrPct = Math.min(100, Math.round((summary.bmr / energy.tdee) * 100));
  const neatPct = Math.min(100, Math.round((energy.neat_and_tef / energy.tdee) * 100));
  const exercisePct = Math.max(0, 100 - bmrPct - neatPct);

  const bmiAccent =
    bmi.tone === 'good'
      ? 'emerald'
      : bmi.tone === 'caution' || bmi.tone === 'warning'
        ? 'amber'
        : 'blue';

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`Welcome back, ${profile.name}`}
        subtitle="Your live metabolic intelligence, energy targets, and daily nutrition overview."
        action={
          <>
            <Button variant="secondary" size="sm" onClick={() => navigate('onboarding')}>
              Edit Profile
            </Button>
            <Button size="sm" onClick={() => navigate('foods')}>
              Log Meal
            </Button>
          </>
        }
      />

      {/* Light Blue Hero Target Banner */}
      <Card className="p-6 border-[#BFDBFE] bg-gradient-to-br from-[#EFF6FF] via-[#F5F9FF] to-white">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="blue">{goalLabel(summary.selected_goal)} Mode</Badge>
              <Badge tone="neutral">
                {activeGoal.percentage_adjustment === 0
                  ? '100% of TDEE'
                  : `${activeGoal.percentage_adjustment > 0 ? '+' : ''}${activeGoal.percentage_adjustment}% vs TDEE`}
              </Badge>
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-4xl sm:text-5xl font-bold tracking-tight text-[#0B1F44] tabular-nums">
                {formatNumber(summary.recommended_calories)}
              </span>
              <span className="text-base font-medium text-[#64748B]">kcal / day recommended</span>
            </div>
            <p className="text-sm text-[#64748B] max-w-xl leading-relaxed">{activeGoal.guidance}</p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button size="sm" onClick={() => navigate('calculator')}>
                Adjust Deficit / Surplus
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
              <Button variant="secondary" size="sm" onClick={() => navigate('macros')}>
                Customize Macros
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center justify-around gap-5 rounded-2xl border border-[#DBEAFE] bg-white p-5 shadow-xs">
            <ProgressRing
              value={consumedKcal}
              max={summary.recommended_calories}
              color={remainingKcal < 0 ? '#F59E0B' : '#2563EB'}
              centerTop={formatNumber(consumedKcal)}
              centerBottom="logged today"
            />
            <div className="space-y-2.5 text-center sm:text-left min-w-[145px]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Remaining Today
                </p>
                <p
                  className={`text-xl font-bold tabular-nums ${
                    remainingKcal < 0 ? 'text-[#D97706]' : 'text-[#0B1F44]'
                  }`}
                >
                  {remainingKcal < 0
                    ? `${formatNumber(Math.abs(remainingKcal))} over`
                    : `${formatNumber(remainingKcal)} kcal`}
                </p>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-[#64748B] mb-1">
                  <span className="font-medium">Protein</span>
                  <span className="tabular-nums font-semibold text-[#172B4D]">
                    {Math.round(consumedProtein)}/{macros.protein_g}g
                  </span>
                </div>
                <ProgressBar
                  value={consumedProtein}
                  max={macros.protein_g}
                  colorClass={consumedProtein >= macros.protein_g ? 'bg-[#16A34A]' : 'bg-[#2563EB]'}
                />
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Primary Metrics Grid — All 10 required dashboard metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Current Weight"
          value={formatWeight(profile.weight_kg, unit).split(' ')[0]}
          unit={unit === 'metric' ? 'kg' : 'lb'}
          sublabel={`Target: ${formatWeight(profile.target_weight_kg, unit)} (${formatWeightDelta(profile.target_weight_kg - profile.weight_kg, unit)})`}
          icon={<Scale className="h-4 w-4" />}
          accent="blue"
          progress={weights?.trends.progress_pct ?? undefined}
        />
        <MetricCard
          label="Height"
          value={formatHeight(profile.height_cm, unit)}
          sublabel={`Healthy range: ${formatWeight(bmi.healthy_weight_min_kg, unit)} – ${formatWeight(bmi.healthy_weight_max_kg, unit)}`}
          icon={<Ruler className="h-4 w-4" />}
          accent="neutral"
        />
        <MetricCard
          label="BMI"
          value={String(bmi.value)}
          unit={bmi.category}
          sublabel="Screening metric (does not measure body fat %)"
          icon={<Gauge className="h-4 w-4" />}
          accent={bmiAccent}
        />
        <MetricCard
          label="Weekly Exercise Burn"
          value={formatNumber(energy.weekly_exercise_calories)}
          unit="kcal"
          sublabel={`+${formatNumber(energy.avg_daily_exercise_calories)} kcal/day average`}
          icon={<TrendingUp className="h-4 w-4" />}
          accent="blue"
        />

        <MetricCard
          label="BMR (Resting Burn)"
          value={formatNumber(summary.bmr)}
          unit="kcal/day"
          sublabel="Mifflin-St Jeor baseline at complete rest"
          icon={<HeartPulse className="h-4 w-4" />}
          accent="neutral"
        />
        <MetricCard
          label="TDEE (Total Daily Burn)"
          value={formatNumber(energy.tdee)}
          unit="kcal/day"
          sublabel={`${energy.activity_label} (×${energy.activity_multiplier}) + exercise`}
          icon={<Flame className="h-4 w-4" />}
          accent="blue"
        />
        <MetricCard
          label="Recommended Calories"
          value={formatNumber(summary.recommended_calories)}
          unit="kcal/day"
          sublabel={`${goalLabel(summary.selected_goal)} target (${activeGoal.daily_delta >= 0 ? '+' : ''}${activeGoal.daily_delta} kcal/day)`}
          icon={<Target className="h-4 w-4" />}
          accent="emerald"
        />
        <MetricCard
          label="Daily Protein Target"
          value={`${macros.protein_g}`}
          unit="g"
          sublabel={`${macros.protein_pct}% · ${macros.protein_g_per_kg} g/kg body weight`}
          icon={<Beef className="h-4 w-4" />}
          accent="blue"
          progress={macros.protein_pct}
        />
      </div>

      {/* Macro Targets Strip (Carbs & Fat alongside Energy Split) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          label="Daily Carbohydrate Target"
          value={`${macros.carbs_g}`}
          unit="g"
          sublabel={`${macros.carbs_pct}% · ${formatNumber(macros.carbs_calories)} kcal (${macros.carbs_g_per_kg} g/kg)`}
          icon={<Wheat className="h-4 w-4" />}
          accent="neutral"
          progress={macros.carbs_pct}
        />
        <MetricCard
          label="Daily Fat Target"
          value={`${macros.fat_g}`}
          unit="g"
          sublabel={`${macros.fat_pct}% · ${formatNumber(macros.fat_calories)} kcal (${macros.fat_g_per_kg} g/kg)`}
          icon={<Droplets className="h-4 w-4" />}
          accent="blue"
          progress={macros.fat_pct}
        />
        <Card className="p-5 sm:col-span-2 lg:col-span-1 flex flex-col justify-between bg-[#F5F9FF] border-[#DBEAFE]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Energy Expenditure Split
            </span>
            <Activity className="h-4 w-4 text-[#2563EB]" />
          </div>
          <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-white border border-[#DBEAFE] gap-0.5 p-0.5">
            <div
              className="bg-[#0B1F44] rounded-l-full transition-all duration-500"
              style={{ width: `${bmrPct}%` }}
              title={`BMR: ${bmrPct}%`}
            />
            <div
              className="bg-[#2563EB] transition-all duration-500"
              style={{ width: `${neatPct}%` }}
              title={`Non-Exercise Activity: ${neatPct}%`}
            />
            <div
              className="bg-[#60A5FA] rounded-r-full transition-all duration-500"
              style={{ width: `${exercisePct}%` }}
              title={`Planned Exercise: ${exercisePct}%`}
            />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
            <div>
              <span className="inline-block h-2 w-2 rounded-full bg-[#0B1F44] mr-1.5" />
              <span className="text-[#64748B]">BMR</span>
              <p className="font-bold text-[#0B1F44] tabular-nums mt-0.5">{bmrPct}%</p>
            </div>
            <div>
              <span className="inline-block h-2 w-2 rounded-full bg-[#2563EB] mr-1.5" />
              <span className="text-[#64748B]">NEAT</span>
              <p className="font-bold text-[#0B1F44] tabular-nums mt-0.5">{neatPct}%</p>
            </div>
            <div>
              <span className="inline-block h-2 w-2 rounded-full bg-[#60A5FA] mr-1.5" />
              <span className="text-[#64748B]">Exercise</span>
              <p className="font-bold text-[#0B1F44] tabular-nums mt-0.5">{exercisePct}%</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold text-[#0B1F44]">Goal Energy Comparison</h2>
              <p className="text-xs text-[#64748B]">
                BMR resting floor vs personalized daily intake targets
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('calculator')}>
              Explore
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          <CalorieComparisonChart summary={summary} />
        </Card>

        <Card className="p-6 lg:col-span-5">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-base font-bold text-[#0B1F44]">Macro Distribution</h2>
              <p className="text-xs text-[#64748B]">
                Sum: {formatNumber(macros.macro_calories_sum)} kcal (target{' '}
                {formatNumber(macros.target_calories)})
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('macros')}>
              Tune
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
          <MacroDonutChart macros={macros} height={200} />
          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <span className="text-[#2563EB] font-bold tabular-nums">{macros.protein_g}g</span>
              <p className="text-[#64748B]">Protein</p>
            </div>
            <div>
              <span className="text-[#0B1F44] font-bold tabular-nums">{macros.carbs_g}g</span>
              <p className="text-[#64748B]">Carbs</p>
            </div>
            <div>
              <span className="text-[#3B82F6] font-bold tabular-nums">{macros.fat_g}g</span>
              <p className="text-[#64748B]">Fat</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Weight Trend Snapshot */}
      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-[#0B1F44]">Weight Progress Trend</h2>
            <p className="text-xs text-[#64748B]">
              {weights && weights.entries.length > 0
                ? `${weights.entries.length} logged weigh-ins · Target ${formatWeight(profile.target_weight_kg, unit)}`
                : 'Add weigh-ins to track your real progress against your target weight.'}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('weights')}>
            Open Weight Tracker
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
        {weights && weights.entries.length >= 2 ? (
          <WeightProgressChart
            entries={weights.entries}
            targetWeightKg={weights.target_weight_kg}
            unit={unit}
            height={240}
          />
        ) : (
          <div className="rounded-xl border border-dashed border-[#BFDBFE] bg-[#F5F9FF] px-5 py-8 text-center">
            <p className="text-sm text-[#64748B]">
              Log at least 2 weigh-ins (or load sample trend data in Settings) to visualize your
              progress curve.
            </p>
          </div>
        )}
      </Card>

      {/* Safety Warnings & Scientific Disclaimer */}
      <SafetyAlertList warnings={summary.warnings} />
      <p className="text-xs text-[#64748B] leading-relaxed">{summary.disclaimer}</p>
    </div>
  );
};
