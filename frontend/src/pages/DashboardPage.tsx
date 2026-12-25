import React, { useMemo } from 'react';
import {
  Activity,
  ArrowRight,
  Beef,
  Droplets,
  Flame,
  Footprints,
  Gauge,
  HeartPulse,
  Minus,
  Moon,
  Plus,
  Ruler,
  Scale,
  Timer,
  Wheat,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatNumber,
  formatShortDate,
  goalLabel,
  shiftISODate,
  todayISO,
} from '../lib/format';
import { formatHeight, formatWeight, formatWeightDelta } from '../lib/units';
import { CalorieIntakeTrendChart, type DailySeriesPoint } from '../components/charts/AnalyticsCharts';
import { WeightProgressChart } from '../components/charts/WeightProgressChart';
import {
  Badge,
  Button,
  Card,
  MetricCard,
  ProgressBar,
  ProgressRing,
  SafetyAlertList,
  Skeleton,
} from '../components/ui';

export const DashboardPage: React.FC = () => {
  const {
    profile,
    summary,
    settings,
    weights,
    todayFoods,
    history,
    historyLoading,
    getCheckIn,
    updateCheckIn,
    checkInGoals,
    requestQuickAddFood,
    navigate,
  } = useApp();

  const today = todayISO();
  const checkIn = getCheckIn(today);

  const weeklySeries = useMemo<DailySeriesPoint[]>(() => {
    const foodsByDate = new Map<string, { calories: number; protein_g: number; carbs_g: number; fat_g: number; count: number }>();
    for (const entry of history?.food_logs ?? []) {
      const prev = foodsByDate.get(entry.logged_date) || {
        calories: 0,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 0,
        count: 0,
      };
      foodsByDate.set(entry.logged_date, {
        calories: prev.calories + entry.calories,
        protein_g: prev.protein_g + entry.protein_g,
        carbs_g: prev.carbs_g + entry.carbs_g,
        fat_g: prev.fat_g + entry.fat_g,
        count: prev.count + 1,
      });
    }

    const weightSet = new Set((weights?.entries ?? []).map((w) => w.logged_date));
    const avgEx = summary?.energy.avg_daily_exercise_calories ?? 0;

    return Array.from({ length: 7 }, (_, i) => {
      const dateStr = shiftISODate(today, i - 6);
      const dayFood = foodsByDate.get(dateStr);
      // Use live todayFoods totals for today so dashboard updates immediately
      const isToday = dateStr === today;
      const kcal = isToday
        ? todayFoods?.totals.calories ?? dayFood?.calories ?? 0
        : dayFood?.calories ?? 0;
      const protein = isToday
        ? todayFoods?.totals.protein_g ?? dayFood?.protein_g ?? 0
        : dayFood?.protein_g ?? 0;
      const carbs = isToday
        ? todayFoods?.totals.carbs_g ?? dayFood?.carbs_g ?? 0
        : dayFood?.carbs_g ?? 0;
      const fat = isToday
        ? todayFoods?.totals.fat_g ?? dayFood?.fat_g ?? 0
        : dayFood?.fat_g ?? 0;

      return {
        date: dateStr,
        label: formatShortDate(dateStr),
        calories: Math.round(kcal),
        protein_g: Number(protein.toFixed(1)),
        carbs_g: Number(carbs.toFixed(1)),
        fat_g: Number(fat.toFixed(1)),
        foodLogged: isToday ? (todayFoods?.entries.length ?? 0) > 0 : (dayFood?.count ?? 0) > 0,
        weightLogged: weightSet.has(dateStr),
        exerciseBaseline: avgEx,
        workoutMinutes: null,
        steps: null,
        waterMl: 0,
        sleepHours: null,
      };
    });
  }, [history?.food_logs, weights?.entries, today, todayFoods, summary?.energy.avg_daily_exercise_calories]);

  if (!profile || !summary) return null;

  const unit = settings.unit_system;
  const activeGoal = summary.goals[summary.selected_goal];
  const { macros, energy, bmi } = summary;

  const targetKcal = summary.recommended_calories;
  const consumedKcal = todayFoods?.totals.calories ?? 0;
  const remainingKcal = targetKcal - consumedKcal;
  const consumedPct = targetKcal > 0 ? Math.min(100, Math.round((consumedKcal / targetKcal) * 100)) : 0;

  const consumedProtein = todayFoods?.totals.protein_g ?? 0;
  const consumedCarbs = todayFoods?.totals.carbs_g ?? 0;
  const consumedFat = todayFoods?.totals.fat_g ?? 0;

  const hasWeeklyFoodLogs = weeklySeries.some((d) => d.foodLogged);
  const weightProgressPct = weights?.trends.progress_pct ?? null;

  const waterPct = checkInGoals.water_ml > 0 ? Math.round((checkIn.water_ml / checkInGoals.water_ml) * 100) : 0;
  const stepsPct =
    checkIn.steps !== null && checkInGoals.steps > 0
      ? Math.round((checkIn.steps / checkInGoals.steps) * 100)
      : undefined;
  const workoutPct =
    checkIn.workout_minutes !== null && checkInGoals.workout_minutes > 0
      ? Math.round((checkIn.workout_minutes / checkInGoals.workout_minutes) * 100)
      : undefined;
  const sleepPct =
    checkIn.sleep_hours !== null && checkInGoals.sleep_hours > 0
      ? Math.round((checkIn.sleep_hours / checkInGoals.sleep_hours) * 100)
      : undefined;

  const bmiTone =
    bmi.tone === 'good'
      ? 'emerald'
      : bmi.tone === 'caution' || bmi.tone === 'warning'
        ? 'amber'
        : 'blue';

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#102A56]">
            Welcome back, {profile.name}
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            {goalLabel(summary.selected_goal)} plan ·{' '}
            {activeGoal.percentage_adjustment === 0
              ? 'Maintenance target at 100% of TDEE'
              : `${activeGoal.percentage_adjustment > 0 ? '+' : ''}${activeGoal.percentage_adjustment}% vs estimated TDEE`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate('analytics')}>
            View Analytics
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('weights')}>
            Log Weigh-In
          </Button>
          <Button size="sm" onClick={() => requestQuickAddFood('breakfast')}>
            <Plus className="h-3.5 w-3.5" />
            Add Food
          </Button>
        </div>
      </div>

      {/* Main Calorie Card */}
      <Card className="p-6 lg:p-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          {/* Circular Progress Visualization */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center lg:border-r lg:border-[#E8EDF5] lg:pr-8">
            <ProgressRing
              value={consumedKcal}
              max={targetKcal}
              size={196}
              stroke={14}
              color={remainingKcal < 0 ? '#F59E0B' : '#2563EB'}
              trackColor="#EFF6FF"
              centerTop={formatNumber(Math.abs(remainingKcal))}
              centerTopClass="text-[32px]"
              centerBottom={remainingKcal < 0 ? 'kcal over target' : 'kcal remaining'}
            />
            <div className="mt-4 flex items-center gap-2">
              <Badge tone={remainingKcal < 0 ? 'amber' : 'blue'}>
                {consumedPct}% of daily budget
              </Badge>
              {remainingKcal >= 0 && consumedKcal > 0 && (
                <Badge tone="emerald">On track</Badge>
              )}
            </div>
          </div>

          {/* Right: 4 Core Energy Numbers + Actions */}
          <div className="lg:col-span-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.06em] text-[#64748B]">
                  Daily Energy Summary
                </p>
                <p className="mt-1 text-sm text-[#64748B] max-w-xl leading-relaxed">
                  {activeGoal.guidance}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => navigate('calculator')}>
                Calorie Engine
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-[14px] border border-[#E8EDF5] bg-[#F8FAFC] p-4">
                <p className="text-[11px] font-medium text-[#64748B]">Daily Target</p>
                <p className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[#102A56] tabular-nums leading-none">
                  {formatNumber(targetKcal)}
                </p>
                <p className="mt-1.5 text-[11px] text-[#64748B]">kcal / day</p>
              </div>

              <div className="rounded-[14px] border border-[#DBEAFE] bg-[#EFF6FF] p-4">
                <p className="text-[11px] font-medium text-[#2563EB]">Consumed</p>
                <p className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[#102A56] tabular-nums leading-none">
                  {formatNumber(consumedKcal)}
                </p>
                <p className="mt-1.5 text-[11px] text-[#64748B]">
                  {todayFoods?.entries.length ?? 0} logged {(todayFoods?.entries.length ?? 0) === 1 ? 'item' : 'items'}
                </p>
              </div>

              <div className="rounded-[14px] border border-[#E8EDF5] bg-[#F8FAFC] p-4">
                <p className="text-[11px] font-medium text-[#64748B]">Remaining</p>
                <p
                  className={`mt-1.5 text-[22px] font-semibold tracking-[-0.02em] tabular-nums leading-none ${
                    remainingKcal < 0 ? 'text-[#B45309]' : 'text-[#16A34A]'
                  }`}
                >
                  {remainingKcal < 0
                    ? `-${formatNumber(Math.abs(remainingKcal))}`
                    : formatNumber(remainingKcal)}
                </p>
                <p className="mt-1.5 text-[11px] text-[#64748B]">
                  {remainingKcal < 0 ? 'kcal over' : 'kcal left'}
                </p>
              </div>

              <div className="rounded-[14px] border border-[#E8EDF5] bg-[#F8FAFC] p-4">
                <p className="text-[11px] font-medium text-[#64748B]">Calories Burned</p>
                <p className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[#102A56] tabular-nums leading-none">
                  {formatNumber(energy.tdee)}
                </p>
                <p className="mt-1.5 text-[11px] text-[#64748B]">
                  incl. {formatNumber(energy.avg_daily_exercise_calories)} exercise
                </p>
              </div>
            </div>

            {/* Subtle Energy Expenditure Breakdown Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span className="font-medium text-[#172033]">Energy Expenditure Split</span>
                <span className="tabular-nums">
                  BMR {formatNumber(summary.bmr)} · NEAT {formatNumber(energy.neat_and_tef)} · Exercise{' '}
                  {formatNumber(energy.avg_daily_exercise_calories)} kcal
                </span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#F1F5F9] gap-0.5">
                <div
                  className="bg-[#102A56] rounded-l-full transition-all duration-500"
                  style={{ width: `${Math.round((summary.bmr / energy.tdee) * 100)}%` }}
                  title={`BMR: ${formatNumber(summary.bmr)} kcal`}
                />
                <div
                  className="bg-[#2563EB] transition-all duration-500"
                  style={{ width: `${Math.round((energy.neat_and_tef / energy.tdee) * 100)}%` }}
                  title={`NEAT & TEF: ${formatNumber(energy.neat_and_tef)} kcal`}
                />
                <div
                  className="bg-[#93C5FD] rounded-r-full transition-all duration-500"
                  style={{
                    width: `${Math.max(
                      0,
                      100 -
                        Math.round((summary.bmr / energy.tdee) * 100) -
                        Math.round((energy.neat_and_tef / energy.tdee) * 100)
                    )}%`,
                  }}
                  title={`Avg Daily Exercise: ${formatNumber(energy.avg_daily_exercise_calories)} kcal`}
                />
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Nutrition Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#102A56]">Daily Nutrition</h3>
          <button
            type="button"
            onClick={() => navigate('macros')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
          >
            Adjust macro targets
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Protein"
            value={`${Math.round(consumedProtein)}`}
            unit={`/ ${macros.protein_g} g`}
            sublabel={
              consumedProtein >= macros.protein_g
                ? `Goal reached · ${macros.protein_g_per_kg} g/kg`
                : `${(macros.protein_g - consumedProtein).toFixed(1)} g remaining · ${macros.protein_pct}% split`
            }
            icon={<Beef className="h-[17px] w-[17px]" strokeWidth={1.75} />}
            accent={consumedProtein >= macros.protein_g ? 'emerald' : 'blue'}
            progress={macros.protein_g > 0 ? (consumedProtein / macros.protein_g) * 100 : 0}
          />
          <MetricCard
            label="Carbohydrates"
            value={`${Math.round(consumedCarbs)}`}
            unit={`/ ${macros.carbs_g} g`}
            sublabel={
              consumedCarbs > macros.carbs_g
                ? `${(consumedCarbs - macros.carbs_g).toFixed(1)} g over · ${macros.carbs_pct}% split`
                : `${(macros.carbs_g - consumedCarbs).toFixed(1)} g remaining · ${macros.carbs_pct}% split`
            }
            icon={<Wheat className="h-[17px] w-[17px]" strokeWidth={1.75} />}
            accent="neutral"
            progress={macros.carbs_g > 0 ? (consumedCarbs / macros.carbs_g) * 100 : 0}
          />
          <MetricCard
            label="Fat"
            value={`${Math.round(consumedFat)}`}
            unit={`/ ${macros.fat_g} g`}
            sublabel={
              consumedFat > macros.fat_g
                ? `${(consumedFat - macros.fat_g).toFixed(1)} g over · ${macros.fat_pct}% split`
                : `${(macros.fat_g - consumedFat).toFixed(1)} g remaining · ${macros.fat_pct}% split`
            }
            icon={<Flame className="h-[17px] w-[17px]" strokeWidth={1.75} />}
            accent="blue"
            progress={macros.fat_g > 0 ? (consumedFat / macros.fat_g) * 100 : 0}
          />
          <Card className="p-5 hover:border-[#BFDBFE] hover:shadow-card-hover transition-all duration-200 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-medium text-[#64748B]">Water Intake</span>
                  <Badge tone="neutral" className="text-[10px] px-1.5 py-0">
                    Local
                  </Badge>
                </div>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB]">
                  <Droplets className="h-[17px] w-[17px]" strokeWidth={1.75} />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-[24px] font-semibold tracking-[-0.02em] text-[#102A56] tabular-nums leading-none">
                  {(checkIn.water_ml / 1000).toFixed(2)}
                </span>
                <span className="text-xs font-medium text-[#64748B]">
                  / {(checkInGoals.water_ml / 1000).toFixed(1)} L
                </span>
              </div>
              <div className="mt-3">
                <ProgressBar
                  value={checkIn.water_ml}
                  max={checkInGoals.water_ml}
                  colorClass={checkIn.water_ml >= checkInGoals.water_ml ? 'bg-[#16A34A]' : 'bg-[#2563EB]'}
                  heightClass="h-1.5"
                />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#64748B] tabular-nums">{waterPct}% logged</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    updateCheckIn(today, { water_ml: Math.max(0, checkIn.water_ml - 250) })
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-[#E8EDF5] bg-white text-[#64748B] hover:border-[#BFDBFE] hover:text-[#2563EB] cursor-pointer"
                  aria-label="Remove 250ml water"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateCheckIn(today, { water_ml: checkIn.water_ml + 250 })}
                  className="inline-flex h-7 items-center gap-0.5 rounded-[8px] bg-[#EFF6FF] border border-[#DBEAFE] px-2 text-[11px] font-medium text-[#2563EB] hover:bg-[#DBEAFE]/70 cursor-pointer"
                  aria-label="Add 250ml water"
                >
                  <Plus className="h-3 w-3" />
                  250ml
                </button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Activity & Recovery Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#102A56]">Activity & Recovery</h3>
          <button
            type="button"
            onClick={() => navigate('activity')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
          >
            Log daily check-in
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Daily Steps"
            value={checkIn.steps !== null ? checkIn.steps.toLocaleString() : '—'}
            unit={checkIn.steps !== null ? `/ ${checkInGoals.steps.toLocaleString()}` : undefined}
            sublabel={
              checkIn.steps !== null
                ? `${Math.round((checkIn.steps / checkInGoals.steps) * 100)}% of daily step goal`
                : 'Not logged yet today · Track in Activity'
            }
            icon={<Footprints className="h-[17px] w-[17px]" strokeWidth={1.75} />}
            accent={stepsPct && stepsPct >= 100 ? 'emerald' : 'blue'}
            progress={stepsPct}
            badge={
              <Badge tone="neutral" className="text-[10px] px-1.5 py-0">
                Local
              </Badge>
            }
          />
          <MetricCard
            label="Workout Duration"
            value={checkIn.workout_minutes !== null ? `${checkIn.workout_minutes}` : '—'}
            unit={checkIn.workout_minutes !== null ? 'min' : undefined}
            sublabel={
              checkIn.workout_minutes !== null
                ? `Goal: ${checkInGoals.workout_minutes} min/day`
                : 'Not logged yet today · Track in Activity'
            }
            icon={<Timer className="h-[17px] w-[17px]" strokeWidth={1.75} />}
            accent={workoutPct && workoutPct >= 100 ? 'emerald' : 'neutral'}
            progress={workoutPct}
            badge={
              <Badge tone="neutral" className="text-[10px] px-1.5 py-0">
                Local
              </Badge>
            }
          />
          <MetricCard
            label="Exercise Calories"
            value={formatNumber(energy.avg_daily_exercise_calories)}
            unit="kcal / day"
            sublabel={`${formatNumber(energy.weekly_exercise_calories)} kcal/wk planned burn`}
            icon={<Activity className="h-[17px] w-[17px]" strokeWidth={1.75} />}
            accent="blue"
            progress={
              energy.tdee > 0
                ? Math.min(100, (energy.avg_daily_exercise_calories / Math.max(energy.tdee * 0.25, 1)) * 100)
                : 0
            }
          />
          <MetricCard
            label="Sleep Duration"
            value={checkIn.sleep_hours !== null ? `${checkIn.sleep_hours}` : '—'}
            unit={checkIn.sleep_hours !== null ? `/ ${checkInGoals.sleep_hours} hrs` : undefined}
            sublabel={
              checkIn.sleep_hours !== null
                ? checkIn.sleep_hours >= checkInGoals.sleep_hours
                  ? 'Recovery target met'
                  : `${(checkInGoals.sleep_hours - checkIn.sleep_hours).toFixed(1)} hrs below target`
                : 'Not logged yet today · Track in Activity'
            }
            icon={<Moon className="h-[17px] w-[17px]" strokeWidth={1.75} />}
            accent={sleepPct && sleepPct >= 100 ? 'emerald' : 'neutral'}
            progress={sleepPct}
            badge={
              <Badge tone="neutral" className="text-[10px] px-1.5 py-0">
                Local
              </Badge>
            }
          />
        </div>
      </div>

      {/* Progress Section: Weekly Calorie Trend + Weight History & Goal Completion */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="p-6 xl:col-span-7 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold tracking-[-0.01em] text-[#102A56]">
                Weekly Calorie Trend
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Last 7 days logged food intake vs your {formatNumber(targetKcal)} kcal daily target
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('analytics')}>
              Full Analytics
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          {historyLoading && !history ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-44 w-full" />
              <Skeleton className="h-4 w-48" />
            </div>
          ) : hasWeeklyFoodLogs ? (
            <CalorieIntakeTrendChart data={weeklySeries} targetCalories={targetKcal} height={260} />
          ) : (
            <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 py-12 text-center">
              <p className="text-sm font-medium text-[#102A56]">No meals logged in the last 7 days</p>
              <p className="mt-1 text-xs text-[#64748B] max-w-sm">
                Log meals in your Food Journal to populate real calorie and protein trend charts.
              </p>
              <Button size="sm" className="mt-4" onClick={() => requestQuickAddFood('breakfast')}>
                <Plus className="h-3.5 w-3.5" />
                Log First Meal
              </Button>
            </div>
          )}
        </Card>

        <Card className="p-6 xl:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-semibold tracking-[-0.01em] text-[#102A56]">
                  Weight History & Goal
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Target {formatWeight(profile.target_weight_kg, unit)} (
                  {formatWeightDelta(profile.target_weight_kg - profile.weight_kg, unit)})
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('weights')}>
                Manage
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>

            {weights && weights.entries.length >= 2 ? (
              <WeightProgressChart
                entries={weights.entries.slice(-14)}
                targetWeightKg={weights.target_weight_kg}
                unit={unit}
                height={220}
              />
            ) : (
              <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-5 py-12 text-center">
                <p className="text-sm font-medium text-[#102A56]">
                  {weights && weights.entries.length === 1
                    ? '1 weigh-in recorded so far'
                    : 'No weigh-ins recorded yet'}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Add at least 2 entries to plot your progress trend line.
                </p>
                <Button variant="secondary" size="sm" className="mt-4" onClick={() => navigate('weights')}>
                  Open Weight Progress
                </Button>
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-[#E8EDF5] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#172033]">Goal Completion</span>
              <span className="font-semibold text-[#16A34A] tabular-nums">
                {weightProgressPct !== null ? `${weightProgressPct}%` : 'Awaiting trend'}
              </span>
            </div>
            <ProgressBar
              value={weightProgressPct ?? 0}
              max={100}
              colorClass="bg-[#16A34A]"
              heightClass="h-2"
            />
          </div>
        </Card>
      </div>

      {/* Compact Metabolic Profile Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4 flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E8EDF5] bg-[#F8FAFC] text-[#102A56]">
            <Scale className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-[#64748B]">Current Weight</p>
            <p className="text-sm font-semibold text-[#102A56] tabular-nums">
              {formatWeight(profile.weight_kg, unit)}
            </p>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E8EDF5] bg-[#F8FAFC] text-[#102A56]">
            <Ruler className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-[#64748B]">Height</p>
            <p className="text-sm font-semibold text-[#102A56] tabular-nums">
              {formatHeight(profile.height_cm, unit)}
            </p>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB]">
            <Gauge className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-[#64748B]">BMI</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-semibold text-[#102A56] tabular-nums">{bmi.value}</span>
              <Badge tone={bmiTone} className="text-[10px] px-1.5 py-0">
                {bmi.category}
              </Badge>
            </div>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#E8EDF5] bg-[#F8FAFC] text-[#102A56]">
            <HeartPulse className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-[#64748B]">Resting BMR</p>
            <div className="flex flex-wrap items-baseline gap-1">
              <span className="text-sm font-semibold text-[#102A56] tabular-nums">
                {formatNumber(summary.bmr)}
              </span>
              <span className="text-[11px] text-[#64748B]">kcal/day</span>
            </div>
          </div>
        </Card>
      </div>

      <SafetyAlertList warnings={summary.warnings} />
    </div>
  );
};
