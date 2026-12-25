import React, { useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Flame,
  Footprints,
  Minus,
  Moon,
  Plus,
  Save,
  Timer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatLongDate, formatNumber, formatShortDate, shiftISODate, todayISO } from '../lib/format';
import {
  ExerciseExpenditureChart,
  type DailySeriesPoint,
} from '../components/charts/AnalyticsCharts';
import { Badge, Button, Card, Input, MetricCard, ProgressBar, Select } from '../components/ui';
import type { ActivityLevel } from '../types';

export const ActivityPage: React.FC = () => {
  const {
    profile,
    summary,
    activityMeta,
    checkIns,
    checkInGoals,
    getCheckIn,
    updateCheckIn,
    updateCheckInGoals,
    saveProfile,
    toast,
  } = useApp();

  const [selectedDate, setSelectedDate] = useState(todayISO());
  const checkIn = getCheckIn(selectedDate);

  // Daily check-in form state synchronized on date change
  const [stepsInput, setStepsInput] = useState(checkIn.steps !== null ? String(checkIn.steps) : '');
  const [workoutInput, setWorkoutInput] = useState(
    checkIn.workout_minutes !== null ? String(checkIn.workout_minutes) : ''
  );
  const [sleepInput, setSleepInput] = useState(
    checkIn.sleep_hours !== null ? String(checkIn.sleep_hours) : ''
  );

  // Backend weekly exercise editor
  const [weeklyExInput, setWeeklyExInput] = useState(
    profile ? String(Math.round(profile.weekly_exercise_calories)) : '0'
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile?.activity_level || 'lightly_active'
  );
  const [savingProfile, setSavingProfile] = useState(false);

  // Goals editor toggle
  const [editingGoals, setEditingGoals] = useState(false);
  const [waterGoal, setWaterGoal] = useState(String(checkInGoals.water_ml));
  const [stepsGoal, setStepsGoal] = useState(String(checkInGoals.steps));
  const [workoutGoal, setWorkoutGoal] = useState(String(checkInGoals.workout_minutes));
  const [sleepGoal, setSleepGoal] = useState(String(checkInGoals.sleep_hours));

  const switchDate = (nextDate: string) => {
    setSelectedDate(nextDate);
    const entry = getCheckIn(nextDate);
    setStepsInput(entry.steps !== null ? String(entry.steps) : '');
    setWorkoutInput(entry.workout_minutes !== null ? String(entry.workout_minutes) : '');
    setSleepInput(entry.sleep_hours !== null ? String(entry.sleep_hours) : '');
  };

  const recentSeries = useMemo<DailySeriesPoint[]>(() => {
    const avgEx = summary?.energy.avg_daily_exercise_calories ?? 0;
    return Array.from({ length: 14 }, (_, i) => {
      const dateStr = shiftISODate(todayISO(), i - 13);
      const entry = checkIns[dateStr];
      return {
        date: dateStr,
        label: formatShortDate(dateStr),
        calories: 0,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 0,
        foodLogged: false,
        weightLogged: false,
        exerciseBaseline: avgEx,
        workoutMinutes: entry?.workout_minutes ?? 0,
        steps: entry?.steps ?? null,
        waterMl: entry?.water_ml ?? 0,
        sleepHours: entry?.sleep_hours ?? null,
      };
    });
  }, [checkIns, summary?.energy.avg_daily_exercise_calories]);

  if (!profile || !summary) return null;

  const { energy } = summary;
  const bmrPct = Math.round((summary.bmr / energy.tdee) * 100);
  const neatPct = Math.round((energy.neat_and_tef / energy.tdee) * 100);
  const exPct = Math.max(0, 100 - bmrPct - neatPct);

  const handleSaveCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedSteps = stepsInput.trim() === '' ? null : Math.max(0, Math.round(Number(stepsInput)));
    const parsedWorkout =
      workoutInput.trim() === '' ? null : Math.max(0, Math.round(Number(workoutInput)));
    const parsedSleep =
      sleepInput.trim() === '' ? null : Math.max(0, Math.min(24, Number(sleepInput)));

    if (parsedSteps !== null && isNaN(parsedSteps)) {
      toast('Enter a valid number of steps.', 'error');
      return;
    }
    if (parsedWorkout !== null && isNaN(parsedWorkout)) {
      toast('Enter a valid workout duration in minutes.', 'error');
      return;
    }
    if (parsedSleep !== null && isNaN(parsedSleep)) {
      toast('Enter a valid sleep duration in hours.', 'error');
      return;
    }

    updateCheckIn(selectedDate, {
      steps: parsedSteps,
      workout_minutes: parsedWorkout,
      sleep_hours: parsedSleep,
    });
    toast(`Daily check-in saved for ${formatLongDate(selectedDate)}.`);
  };

  const handleSaveExerciseProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(weeklyExInput);
    if (isNaN(parsed) || parsed < 0 || parsed > 25000) {
      toast('Weekly exercise calories must be between 0 and 25,000 kcal.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await saveProfile({
        name: profile.name,
        age: profile.age,
        sex: profile.sex,
        height_cm: profile.height_cm,
        weight_kg: profile.weight_kg,
        target_weight_kg: profile.target_weight_kg,
        weekly_exercise_calories: parsed,
        activity_level: activityLevel,
        selected_goal: profile.selected_goal,
      });
      toast('Activity level & weekly exercise burn updated in backend.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to update activity profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveGoals = () => {
    updateCheckInGoals({
      water_ml: Math.max(500, Number(waterGoal) || 2500),
      steps: Math.max(1000, Number(stepsGoal) || 8000),
      workout_minutes: Math.max(10, Number(workoutGoal) || 45),
      sleep_hours: Math.max(4, Math.min(12, Number(sleepGoal) || 8)),
    });
    setEditingGoals(false);
    toast('Daily habit goals updated.');
  };

  const hasLocalWorkouts = recentSeries.some((d) => (d.workoutMinutes ?? 0) > 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#102A56]">
            Activity & Energy
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Combine your backend-persisted metabolic burn with daily step, workout, water, and sleep check-ins.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-[10px] border border-[#E8EDF5] bg-white p-1">
          <button
            type="button"
            onClick={() => switchDate(shiftISODate(selectedDate, -1))}
            className="rounded-[8px] p-1.5 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB] cursor-pointer"
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => switchDate(e.target.value)}
            className="bg-transparent text-xs font-medium text-[#102A56] px-2 outline-none cursor-pointer"
          />
          <button
            type="button"
            onClick={() => switchDate(shiftISODate(selectedDate, 1))}
            className="rounded-[8px] p-1.5 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB] cursor-pointer"
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Weekly Exercise Burn"
          value={formatNumber(energy.weekly_exercise_calories)}
          unit="kcal"
          sublabel={`+${formatNumber(energy.avg_daily_exercise_calories)} kcal/day average`}
          icon={<Flame className="h-[17px] w-[17px]" strokeWidth={1.75} />}
          accent="blue"
        />
        <MetricCard
          label="Daily Steps"
          value={checkIn.steps !== null ? checkIn.steps.toLocaleString() : '—'}
          unit={checkIn.steps !== null ? `/ ${checkInGoals.steps.toLocaleString()}` : undefined}
          sublabel={formatShortDate(selectedDate)}
          icon={<Footprints className="h-[17px] w-[17px]" strokeWidth={1.75} />}
          accent="blue"
          progress={
            checkIn.steps !== null ? (checkIn.steps / checkInGoals.steps) * 100 : undefined
          }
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
          sublabel={`Goal: ${checkInGoals.workout_minutes} min/day`}
          icon={<Timer className="h-[17px] w-[17px]" strokeWidth={1.75} />}
          accent="neutral"
          progress={
            checkIn.workout_minutes !== null
              ? (checkIn.workout_minutes / checkInGoals.workout_minutes) * 100
              : undefined
          }
          badge={
            <Badge tone="neutral" className="text-[10px] px-1.5 py-0">
              Local
            </Badge>
          }
        />
        <MetricCard
          label="Sleep Duration"
          value={checkIn.sleep_hours !== null ? `${checkIn.sleep_hours}` : '—'}
          unit={checkIn.sleep_hours !== null ? `hrs` : undefined}
          sublabel={`Target: ${checkInGoals.sleep_hours} hrs/night`}
          icon={<Moon className="h-[17px] w-[17px]" strokeWidth={1.75} />}
          accent={
            checkIn.sleep_hours !== null && checkIn.sleep_hours >= checkInGoals.sleep_hours
              ? 'emerald'
              : 'neutral'
          }
          progress={
            checkIn.sleep_hours !== null
              ? (checkIn.sleep_hours / checkInGoals.sleep_hours) * 100
              : undefined
          }
          badge={
            <Badge tone="neutral" className="text-[10px] px-1.5 py-0">
              Local
            </Badge>
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Daily Check-In Logger (Local) */}
        <Card className="p-6 xl:col-span-6 space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-[#102A56]">Daily Check-In</h3>
                <Badge tone="neutral">Saved locally</Badge>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                Optional habit tracking for {formatLongDate(selectedDate)} (stored on this device).
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEditingGoals((v) => !v)}
            >
              {editingGoals ? 'Close Goals' : 'Edit Goals'}
            </Button>
          </div>

          {/* Water quick control */}
          <div className="rounded-[14px] border border-[#E8EDF5] bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB]">
                  <Droplets className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-medium text-[#102A56]">Water Intake</p>
                  <p className="text-[11px] text-[#64748B] tabular-nums">
                    {checkIn.water_ml.toLocaleString()} / {checkInGoals.water_ml.toLocaleString()} ml
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateCheckIn(selectedDate, { water_ml: Math.max(0, checkIn.water_ml - 250) })
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E8EDF5] bg-white text-[#64748B] hover:border-[#BFDBFE] hover:text-[#2563EB] cursor-pointer"
                  aria-label="Remove 250ml"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateCheckIn(selectedDate, { water_ml: checkIn.water_ml + 250 })
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-[8px] bg-[#2563EB] px-2.5 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                  250 ml
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateCheckIn(selectedDate, { water_ml: checkIn.water_ml + 500 })
                  }
                  className="inline-flex h-8 items-center rounded-[8px] border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 text-xs font-medium text-[#2563EB] hover:bg-[#DBEAFE]/60 cursor-pointer"
                >
                  +500
                </button>
              </div>
            </div>
            <ProgressBar
              value={checkIn.water_ml}
              max={checkInGoals.water_ml}
              colorClass={checkIn.water_ml >= checkInGoals.water_ml ? 'bg-[#16A34A]' : 'bg-[#2563EB]'}
            />
          </div>

          <form onSubmit={handleSaveCheckIn} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <Input
                id="checkin-steps"
                label="Steps"
                type="number"
                min={0}
                step={100}
                placeholder="e.g. 8500"
                value={stepsInput}
                onChange={(e) => setStepsInput(e.target.value)}
              />
              <Input
                id="checkin-workout"
                label="Workout (min)"
                type="number"
                min={0}
                step={5}
                placeholder="e.g. 45"
                value={workoutInput}
                onChange={(e) => setWorkoutInput(e.target.value)}
              />
              <Input
                id="checkin-sleep"
                label="Sleep (hrs)"
                type="number"
                min={0}
                max={24}
                step={0.5}
                placeholder="e.g. 7.5"
                value={sleepInput}
                onChange={(e) => setSleepInput(e.target.value)}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm">
                <Save className="h-3.5 w-3.5" />
                Save Check-In
              </Button>
            </div>
          </form>

          {editingGoals && (
            <div className="pt-4 border-t border-[#E8EDF5] space-y-3">
              <p className="text-xs font-semibold text-[#102A56]">Daily Habit Targets</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Input
                  id="goal-water"
                  label="Water (ml)"
                  type="number"
                  value={waterGoal}
                  onChange={(e) => setWaterGoal(e.target.value)}
                />
                <Input
                  id="goal-steps"
                  label="Steps"
                  type="number"
                  value={stepsGoal}
                  onChange={(e) => setStepsGoal(e.target.value)}
                />
                <Input
                  id="goal-workout"
                  label="Workout (m)"
                  type="number"
                  value={workoutGoal}
                  onChange={(e) => setWorkoutGoal(e.target.value)}
                />
                <Input
                  id="goal-sleep"
                  label="Sleep (hrs)"
                  type="number"
                  step={0.5}
                  value={sleepGoal}
                  onChange={(e) => setSleepGoal(e.target.value)}
                />
              </div>
              <Button variant="secondary" size="sm" onClick={handleSaveGoals}>
                Update Targets
              </Button>
            </div>
          )}
        </Card>

        {/* Backend Metabolic Exercise Model */}
        <Card className="p-6 xl:col-span-6 space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-[#102A56]">
                  Exercise Energy Baseline
                </h3>
                <Badge tone="blue">Synced to API</Badge>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">
                Used by your calorie engine to compute TDEE without double-counting workouts.
              </p>
            </div>
          </div>

          <div className="rounded-[14px] border border-[#E8EDF5] bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-white border border-[#E8EDF5] gap-0.5 p-0.5">
              <div className="bg-[#102A56] rounded-l-full" style={{ width: `${bmrPct}%` }} />
              <div className="bg-[#2563EB]" style={{ width: `${neatPct}%` }} />
              <div className="bg-[#93C5FD] rounded-r-full" style={{ width: `${exPct}%` }} />
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <span className="inline-block h-2 w-2 rounded-full bg-[#102A56] mr-1.5" />
                <span className="text-[#64748B]">BMR</span>
                <p className="font-semibold text-[#102A56] tabular-nums mt-0.5">
                  {formatNumber(summary.bmr)} kcal ({bmrPct}%)
                </p>
              </div>
              <div>
                <span className="inline-block h-2 w-2 rounded-full bg-[#2563EB] mr-1.5" />
                <span className="text-[#64748B]">NEAT</span>
                <p className="font-semibold text-[#102A56] tabular-nums mt-0.5">
                  {formatNumber(energy.neat_and_tef)} kcal ({neatPct}%)
                </p>
              </div>
              <div>
                <span className="inline-block h-2 w-2 rounded-full bg-[#93C5FD] mr-1.5" />
                <span className="text-[#64748B]">Exercise</span>
                <p className="font-semibold text-[#102A56] tabular-nums mt-0.5">
                  {formatNumber(energy.avg_daily_exercise_calories)} kcal ({exPct}%)
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveExerciseProfile} className="space-y-4">
            <Select
              id="activity-level-select"
              label="Non-Exercise Activity Level"
              value={activityLevel}
              onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
              hint="Daily movement outside structured workouts (job, walking, chores)."
            >
              {activityMeta.map((lvl) => (
                <option key={lvl.value} value={lvl.value}>
                  {lvl.label} (×{lvl.multiplier})
                </option>
              ))}
            </Select>

            <Input
              id="activity-weekly-ex"
              label="Weekly Exercise Calories Burned (kcal / week)"
              type="number"
              min={0}
              max={25000}
              step={50}
              value={weeklyExInput}
              onChange={(e) => setWeeklyExInput(e.target.value)}
              hint={`Adds ~${Math.round((parseFloat(weeklyExInput) || 0) / 7)} kcal/day average to your TDEE.`}
            />

            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={savingProfile}>
                <Activity className="h-3.5 w-3.5" />
                {savingProfile ? 'Updating...' : 'Update Energy Profile'}
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* 14-day Exercise / Workout Chart */}
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-semibold text-[#102A56]">
              {hasLocalWorkouts ? '14-Day Logged Workout Duration' : '14-Day Exercise Expenditure Baseline'}
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              {hasLocalWorkouts
                ? 'Minutes logged via daily check-ins on this device.'
                : 'Showing your backend weekly exercise average. Log workout durations above to chart session minutes.'}
            </p>
          </div>
          <Badge tone={hasLocalWorkouts ? 'emerald' : 'blue'}>
            {hasLocalWorkouts ? 'Check-in sessions' : `${formatNumber(energy.avg_daily_exercise_calories)} kcal/day`}
          </Badge>
        </div>
        <ExerciseExpenditureChart
          data={recentSeries}
          avgDailyExercise={energy.avg_daily_exercise_calories}
          height={240}
        />
      </Card>
    </div>
  );
};
