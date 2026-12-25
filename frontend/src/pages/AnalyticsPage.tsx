import React, { useMemo, useState } from 'react';
import {
  Activity,
  Beef,
  CalendarCheck,
  Flame,
  RefreshCw,
  Scale,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { hasAnyCheckInValue } from '../lib/checkins';
import { formatNumber, formatShortDate, shiftISODate, todayISO } from '../lib/format';
import { formatWeightDelta } from '../lib/units';
import {
  CalorieIntakeTrendChart,
  ConsistencyGrid,
  ExerciseExpenditureChart,
  ProteinTrendChart,
  type DailySeriesPoint,
} from '../components/charts/AnalyticsCharts';
import { WeightProgressChart } from '../components/charts/WeightProgressChart';
import { Badge, Button, Card, MetricCard, Skeleton } from '../components/ui';

type TimeRange = '7d' | '30d' | '90d' | 'all';

const RANGE_OPTIONS: { id: TimeRange; label: string; days: number | null }[] = [
  { id: '7d', label: '7D', days: 7 },
  { id: '30d', label: '30D', days: 30 },
  { id: '90d', label: '90D', days: 90 },
  { id: 'all', label: 'All Time', days: null },
];

export const AnalyticsPage: React.FC = () => {
  const {
    profile,
    summary,
    settings,
    weights,
    history,
    historyLoading,
    refreshHistory,
    refreshWeights,
    checkIns,
    toast,
  } = useApp();

  const [range, setRange] = useState<TimeRange>('30d');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refreshHistory(), refreshWeights()]);
      toast('Analytics refreshed from backend.', 'info');
    } finally {
      setRefreshing(false);
    }
  };

  const { dailySeries, filteredWeights, stats } = useMemo(() => {
    const today = todayISO();
    const foodsByDate = new Map<
      string,
      { calories: number; protein_g: number; carbs_g: number; fat_g: number; count: number }
    >();

    for (const f of history?.food_logs ?? []) {
      const prev = foodsByDate.get(f.logged_date) || {
        calories: 0,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 0,
        count: 0,
      };
      foodsByDate.set(f.logged_date, {
        calories: prev.calories + f.calories,
        protein_g: prev.protein_g + f.protein_g,
        carbs_g: prev.carbs_g + f.carbs_g,
        fat_g: prev.fat_g + f.fat_g,
        count: prev.count + 1,
      });
    }

    const allWeights = weights?.entries ?? [];
    const weightDates = new Set(allWeights.map((w) => w.logged_date));

    const rangeOpt = RANGE_OPTIONS.find((r) => r.id === range)!;
    let startDate: string;
    if (rangeOpt.days !== null) {
      startDate = shiftISODate(today, -(rangeOpt.days - 1));
    } else {
      const candidateDates: string[] = [
        ...foodsByDate.keys(),
        ...allWeights.map((w) => w.logged_date),
        ...Object.keys(checkIns).filter((d) => hasAnyCheckInValue(checkIns[d])),
      ].sort();
      startDate = candidateDates[0] || shiftISODate(today, -29);
    }

    // Build contiguous daily series from startDate through today (capped at 180 points for visual clarity)
    const dates: string[] = [];
    let cursor = startDate;
    let guard = 0;
    while (cursor <= today && guard < 180) {
      dates.push(cursor);
      cursor = shiftISODate(cursor, 1);
      guard += 1;
    }

    // If all-time span exceeded 180 days, show the most recent 180 days ending today
    if (cursor <= today) {
      dates.length = 0;
      for (let i = 179; i >= 0; i--) {
        dates.push(shiftISODate(today, -i));
      }
    }

    const avgEx = summary?.energy.avg_daily_exercise_calories ?? 0;

    const series: DailySeriesPoint[] = dates.map((dateStr) => {
      const food = foodsByDate.get(dateStr);
      const ci = checkIns[dateStr];
      return {
        date: dateStr,
        label: formatShortDate(dateStr),
        calories: Math.round(food?.calories ?? 0),
        protein_g: Number((food?.protein_g ?? 0).toFixed(1)),
        carbs_g: Number((food?.carbs_g ?? 0).toFixed(1)),
        fat_g: Number((food?.fat_g ?? 0).toFixed(1)),
        foodLogged: (food?.count ?? 0) > 0,
        weightLogged: weightDates.has(dateStr),
        exerciseBaseline: avgEx,
        workoutMinutes: ci?.workout_minutes ?? null,
        steps: ci?.steps ?? null,
        waterMl: ci?.water_ml ?? 0,
        sleepHours: ci?.sleep_hours ?? null,
      };
    });

    const fWeights =
      rangeOpt.days === null ? allWeights : allWeights.filter((w) => w.logged_date >= startDate);

    const loggedFoodDays = series.filter((d) => d.foodLogged);
    const avgCalories = loggedFoodDays.length
      ? Math.round(loggedFoodDays.reduce((acc, d) => acc + d.calories, 0) / loggedFoodDays.length)
      : null;
    const avgProtein = loggedFoodDays.length
      ? Number(
          (
            loggedFoodDays.reduce((acc, d) => acc + d.protein_g, 0) / loggedFoodDays.length
          ).toFixed(1)
        )
      : null;

    const weightDelta =
      fWeights.length >= 2
        ? fWeights[fWeights.length - 1].weight_kg - fWeights[0].weight_kg
        : null;

    const activeDays = series.filter(
      (d) =>
        d.foodLogged ||
        d.weightLogged ||
        (d.workoutMinutes ?? 0) > 0 ||
        (d.steps ?? 0) > 0 ||
        d.waterMl > 0
    ).length;

    const consistencyPct = series.length > 0 ? Math.round((activeDays / series.length) * 100) : 0;

    return {
      dailySeries: series,
      filteredWeights: fWeights,
      stats: {
        loggedFoodDays: loggedFoodDays.length,
        avgCalories,
        avgProtein,
        weightDelta,
        activeDays,
        totalDays: series.length,
        consistencyPct,
      },
    };
  }, [history?.food_logs, weights?.entries, checkIns, range, summary?.energy.avg_daily_exercise_calories]);

  if (!profile || !summary) return null;

  const unit = settings.unit_system;
  const targetKcal = summary.recommended_calories;
  const targetProtein = summary.macros.protein_g;
  const hasFoodLogs = stats.loggedFoodDays > 0;

  return (
    <div className="space-y-6">
      {/* Header + Time Range Segmented Control */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#102A56]">
            Health Analytics
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Real historical trends across calorie intake, weight, protein, and consistency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-[12px] border border-[#E8EDF5] bg-white p-1"
            role="tablist"
            aria-label="Analytics timeframe"
          >
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRange(opt.id)}
                  className={`rounded-[9px] px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#102A56]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Avg Daily Calories"
          value={stats.avgCalories !== null ? formatNumber(stats.avgCalories) : '—'}
          unit={stats.avgCalories !== null ? 'kcal' : undefined}
          sublabel={
            stats.avgCalories !== null
              ? `Across ${stats.loggedFoodDays} logged ${stats.loggedFoodDays === 1 ? 'day' : 'days'} · Target ${formatNumber(targetKcal)}`
              : 'No food logs in this range'
          }
          icon={<Flame className="h-[17px] w-[17px]" strokeWidth={1.75} />}
          accent="blue"
          progress={
            stats.avgCalories !== null ? (stats.avgCalories / Math.max(targetKcal, 1)) * 100 : undefined
          }
        />
        <MetricCard
          label="Avg Daily Protein"
          value={stats.avgProtein !== null ? `${stats.avgProtein}` : '—'}
          unit={stats.avgProtein !== null ? 'g' : undefined}
          sublabel={
            stats.avgProtein !== null
              ? `Goal: ${targetProtein}g/day`
              : 'No food logs in this range'
          }
          icon={<Beef className="h-[17px] w-[17px]" strokeWidth={1.75} />}
          accent={
            stats.avgProtein !== null && stats.avgProtein >= targetProtein ? 'emerald' : 'neutral'
          }
          progress={
            stats.avgProtein !== null ? (stats.avgProtein / Math.max(targetProtein, 1)) * 100 : undefined
          }
        />
        <MetricCard
          label="Weight Change"
          value={
            stats.weightDelta !== null
              ? formatWeightDelta(stats.weightDelta, unit).split(' ')[0]
              : '—'
          }
          unit={stats.weightDelta !== null ? (unit === 'imperial' ? 'lb' : 'kg') : undefined}
          sublabel={`${filteredWeights.length} ${filteredWeights.length === 1 ? 'weigh-in' : 'weigh-ins'} in range`}
          icon={<Scale className="h-[17px] w-[17px]" strokeWidth={1.75} />}
          accent={stats.weightDelta !== null && stats.weightDelta !== 0 ? 'emerald' : 'neutral'}
        />
        <MetricCard
          label="Logging Consistency"
          value={`${stats.consistencyPct}%`}
          sublabel={`${stats.activeDays} of ${stats.totalDays} days with activity or logs`}
          icon={<CalendarCheck className="h-[17px] w-[17px]" strokeWidth={1.75} />}
          accent={stats.consistencyPct >= 70 ? 'emerald' : 'blue'}
          progress={stats.consistencyPct}
        />
      </div>

      {/* Primary Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-[#102A56]">Calorie Intake</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Daily logged intake vs {formatNumber(targetKcal)} kcal target
              </p>
            </div>
            <Badge tone="blue">{RANGE_OPTIONS.find((r) => r.id === range)?.label}</Badge>
          </div>
          {historyLoading && !history ? (
            <Skeleton className="h-64 w-full" />
          ) : hasFoodLogs ? (
            <CalorieIntakeTrendChart
              data={dailySeries}
              targetCalories={targetKcal}
              height={265}
              variant={range === '90d' || range === 'all' ? 'area' : 'bar'}
            />
          ) : (
            <div className="flex h-[265px] flex-col items-center justify-center rounded-[12px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 text-center">
              <p className="text-sm font-medium text-[#102A56]">No calorie logs in this timeframe</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Log meals in Food Journal (or load sample history in Settings) to see intake curves.
              </p>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-[#102A56]">Weight Progression</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Blue line: logged weight · Dashed: 3-point moving average · Green: target
              </p>
            </div>
            <Badge tone="emerald">{filteredWeights.length} pts</Badge>
          </div>
          {filteredWeights.length >= 2 ? (
            <WeightProgressChart
              entries={filteredWeights}
              targetWeightKg={weights?.target_weight_kg ?? null}
              unit={unit}
              height={265}
            />
          ) : (
            <div className="flex h-[265px] flex-col items-center justify-center rounded-[12px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 text-center">
              <p className="text-sm font-medium text-[#102A56]">
                Need at least 2 weigh-ins in this range
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Switch to All Time or add entries in Weight Progress.
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* Secondary Charts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-[#102A56]">Protein Consumption</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Daily grams logged against your {targetProtein}g target
              </p>
            </div>
            <Badge tone="neutral">{targetProtein}g goal</Badge>
          </div>
          {historyLoading && !history ? (
            <Skeleton className="h-60 w-full" />
          ) : hasFoodLogs ? (
            <ProteinTrendChart data={dailySeries} targetProteinG={targetProtein} height={240} />
          ) : (
            <div className="flex h-[240px] flex-col items-center justify-center rounded-[12px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 text-center">
              <p className="text-sm font-medium text-[#102A56]">No protein data in this range</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Protein trends populate automatically from your real Food Journal logs.
              </p>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-[#102A56]">Exercise Expenditure</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Shows logged workout minutes when available, otherwise planned daily burn baseline
              </p>
            </div>
            <Badge tone="blue">
              <Activity className="h-3 w-3" />
              {formatNumber(summary.energy.avg_daily_exercise_calories)} kcal/d
            </Badge>
          </div>
          <ExerciseExpenditureChart
            data={dailySeries}
            avgDailyExercise={summary.energy.avg_daily_exercise_calories}
            height={240}
          />
        </Card>
      </div>

      {/* Consistency Matrix */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#102A56]">Activity & Logging Consistency</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Intensity reflects food logs, weigh-ins, and local activity check-ins recorded each day.
            </p>
          </div>
          <Badge tone={stats.consistencyPct >= 60 ? 'emerald' : 'neutral'}>
            {stats.activeDays} active {stats.activeDays === 1 ? 'day' : 'days'}
          </Badge>
        </div>
        <ConsistencyGrid data={dailySeries} />
      </Card>
    </div>
  );
};
