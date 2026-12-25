import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Dumbbell,
  Flame,
  Info,
  Scale,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { formatLongDate, formatNumber } from '../lib/format';
import { formatWeight, formatWeightRate } from '../lib/units';
import type { CalculationSummary, GoalType } from '../types';
import { CalorieComparisonChart } from '../components/charts/CalorieComparisonChart';
import { Badge, Button, Card, SafetyAlertList, SectionHeader } from '../components/ui';

export const CalculatorPage: React.FC = () => {
  const { profile, settings, summary, switchGoal, updateSettings, navigate, toast } = useApp();

  const [deficitPct, setDeficitPct] = useState(settings.deficit_pct);
  const [surplusPct, setSurplusPct] = useState(settings.surplus_pct);
  const [preview, setPreview] = useState<CalculationSummary | null>(summary);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDeficitPct(settings.deficit_pct);
    setSurplusPct(settings.surplus_pct);
  }, [settings.deficit_pct, settings.surplus_pct]);

  useEffect(() => {
    if (!profile) return;
    const timer = window.setTimeout(() => {
      api
        .previewCalculations({
          age: profile.age,
          sex: profile.sex,
          height_cm: profile.height_cm,
          weight_kg: profile.weight_kg,
          target_weight_kg: profile.target_weight_kg,
          weekly_exercise_calories: profile.weekly_exercise_calories,
          activity_level: profile.activity_level,
          selected_goal: profile.selected_goal,
          deficit_pct: deficitPct,
          surplus_pct: surplusPct,
          macro_mode: settings.macro_mode,
          protein_g_per_kg: settings.protein_g_per_kg,
          fat_pct: settings.fat_pct,
          protein_ratio_pct: settings.protein_ratio_pct,
          carbs_ratio_pct: settings.carbs_ratio_pct,
          fat_ratio_pct: settings.fat_ratio_pct,
        })
        .then(setPreview)
        .catch(() => undefined);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [profile, deficitPct, surplusPct, settings]);

  if (!profile || !preview) return null;

  const unit = settings.unit_system;
  const dirty =
    Math.abs(deficitPct - settings.deficit_pct) >= 0.1 ||
    Math.abs(surplusPct - settings.surplus_pct) >= 0.1;

  const saveAdjustments = async () => {
    setSaving(true);
    try {
      await updateSettings({ deficit_pct: deficitPct, surplus_pct: surplusPct });
      toast('Deficit & surplus settings saved across all pages.');
    } catch {
      toast('Failed to save adjustments.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const resetDefaults = () => {
    setDeficitPct(17.5);
    setSurplusPct(7.5);
  };

  const goalCards: {
    key: GoalType;
    icon: React.ReactNode;
  }[] = [
    { key: 'fat_loss', icon: <TrendingDown className="h-5 w-5 text-[#2563EB]" /> },
    { key: 'maintenance', icon: <Scale className="h-5 w-5 text-[#16A34A]" /> },
    { key: 'muscle_gain', icon: <TrendingUp className="h-5 w-5 text-[#2563EB]" /> },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Calorie Intelligence Engine"
        subtitle="Compare fat loss, maintenance, and lean muscle gain targets. Customize your deficit and surplus safely."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-[10px] border border-[#E8EDF5] bg-white p-1">
              <button
                type="button"
                className="rounded-[7px] bg-[#EFF6FF] px-3 py-1 text-xs font-medium text-[#2563EB] cursor-pointer"
              >
                Calories
              </button>
              <button
                type="button"
                onClick={() => navigate('macros')}
                className="rounded-[7px] px-3 py-1 text-xs font-medium text-[#64748B] hover:text-[#102A56] cursor-pointer"
              >
                Macros
              </button>
            </div>
            {dirty && (
              <Button size="sm" onClick={saveAdjustments} disabled={saving}>
                {saving ? 'Saving...' : 'Save Adjustments'}
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={resetDefaults}>
              Reset Recommended
            </Button>
          </div>
        }
      />

      {/* Three Personalized Goal Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {goalCards.map(({ key, icon }) => {
          const g = preview.goals[key];
          const isActive = profile.selected_goal === key;
          return (
            <Card
              key={key}
              className={`p-6 flex flex-col justify-between ${
                isActive
                  ? 'border-[#2563EB] bg-[#EFF6FF]/65 ring-1 ring-[#2563EB]/20 shadow-card-hover'
                  : 'hover:border-[#BFDBFE]'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                        isActive
                          ? 'bg-white border-[#BFDBFE]'
                          : 'bg-[#EFF6FF] border-[#DBEAFE]'
                      }`}
                    >
                      {icon}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#102A56]">{g.title}</h3>
                      <p className="text-[11px] font-medium text-[#64748B]">
                        {g.recommended_range_label}
                      </p>
                    </div>
                  </div>
                  {isActive && <Badge tone="blue">Active</Badge>}
                </div>

                <div className="mt-5 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-[#102A56] tabular-nums">
                    {formatNumber(g.daily_calories)}
                  </span>
                  <span className="text-sm font-medium text-[#64748B]">kcal / day</span>
                </div>

                <p className="mt-1 text-xs font-semibold text-[#2563EB] tabular-nums">
                  {g.daily_delta === 0
                    ? 'Equal to estimated TDEE'
                    : `${g.daily_delta > 0 ? '+' : ''}${formatNumber(g.daily_delta)} kcal/day (${g.percentage_adjustment > 0 ? '+' : ''}${g.percentage_adjustment}%)`}
                </p>

                {/* Weekly Rate & Timeline */}
                <div className="mt-5 space-y-2.5 border-t border-[#E8EDF5] pt-4 text-xs">
                  {key !== 'maintenance' ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#64748B]">
                        Est. weekly {key === 'fat_loss' ? 'loss' : 'gain'}
                      </span>
                      <span className="font-bold text-[#102A56] tabular-nums">
                        {formatWeightRate(g.weekly_weight_change_kg_min, unit)} –{' '}
                        {formatWeightRate(g.weekly_weight_change_kg_max, unit)}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#64748B]">Expected weight trend</span>
                      <span className="font-bold text-[#16A34A]">Stable (~0/wk)</span>
                    </div>
                  )}

                  {g.timeline.applicable && g.timeline.estimated_date && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[#64748B]">
                        <CalendarClock className="h-3.5 w-3.5 text-[#2563EB]" />
                        To {formatWeight(profile.target_weight_kg, unit)}
                      </span>
                      <span className="font-semibold text-[#172033] tabular-nums">
                        ~{g.timeline.estimated_weeks_min}–{g.timeline.estimated_weeks_max} wks
                      </span>
                    </div>
                  )}

                  {g.timeline.applicable && g.timeline.estimated_date && (
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                      <span>Projected date (approx.)</span>
                      <span className="font-medium text-[#172033]">
                        {formatLongDate(g.timeline.estimated_date)}
                      </span>
                    </div>
                  )}

                  {!g.timeline.applicable && key !== 'maintenance' && (
                    <p className="text-[11px] text-[#64748B]">{g.timeline.note}</p>
                  )}

                  {g.is_below_safety_floor && (
                    <div className="flex items-center gap-1.5 rounded-lg bg-[#FFFBEB] border border-[#FCD34D] px-2.5 py-1.5 text-[11px] font-medium text-[#92400E]">
                      <AlertTriangle className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                      Below {g.safety_floor_kcal} kcal safety guideline
                    </div>
                  )}

                  {!g.is_below_safety_floor && g.is_below_bmr && (
                    <div className="flex items-center gap-1.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-1.5 text-[11px] font-medium text-[#92400E]">
                      <AlertTriangle className="h-3.5 w-3.5 text-[#F59E0B] shrink-0" />
                      Below estimated BMR ({preview.bmr} kcal)
                    </div>
                  )}
                </div>

                <p className="mt-4 text-xs text-[#64748B] leading-relaxed">{g.guidance}</p>

                {key === 'muscle_gain' && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl bg-white border border-[#DBEAFE] px-3 py-2 text-[11px] text-[#1E3A8A]">
                    <Dumbbell className="h-3.5 w-3.5 text-[#2563EB] shrink-0 mt-0.5" />
                    <span>
                      Pair surplus with progressive resistance training and ~
                      {preview.macros_by_goal.muscle_gain.protein_g}g protein/day to prioritize lean
                      mass.
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-5 pt-4 border-t border-[#E8EDF5]">
                <Button
                  variant={isActive ? 'secondary' : 'primary'}
                  className="w-full"
                  size="sm"
                  disabled={isActive}
                  onClick={() => switchGoal(key)}
                >
                  {isActive ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                      Selected Active Goal
                    </>
                  ) : (
                    `Set ${g.title} as Active`
                  )}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Adjustable Sliders & Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-6 space-y-6">
          <div>
            <h2 className="text-base font-bold text-[#102A56]">Adjust Deficit & Surplus</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Changes preview live and sync across your dashboard, macros, and food tracker when
              saved.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-[#172033]">Fat Loss Deficit</label>
              <div className="flex items-center gap-2">
                <Badge
                  tone={deficitPct > 20 ? 'amber' : deficitPct >= 15 ? 'emerald' : 'neutral'}
                >
                  {deficitPct > 20
                    ? 'Aggressive'
                    : deficitPct >= 15
                      ? 'Optimal Moderate'
                      : 'Conservative'}
                </Badge>
                <span className="text-sm font-bold text-[#2563EB] tabular-nums w-12 text-right">
                  −{deficitPct.toFixed(1)}%
                </span>
              </div>
            </div>
            <input
              type="range"
              className="silycaly-slider"
              min={5}
              max={30}
              step={0.5}
              value={deficitPct}
              onChange={(e) => setDeficitPct(parseFloat(e.target.value))}
            />
            <div className="flex justify-between text-[11px] text-[#64748B] tabular-nums">
              <span>5% (Gentle)</span>
              <span className="font-semibold text-[#16A34A]">Recommended: 15–20%</span>
              <span>30% (Avoid)</span>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#E8EDF5]">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-[#172033]">Muscle Gain Surplus</label>
              <div className="flex items-center gap-2">
                <Badge
                  tone={surplusPct > 10 ? 'amber' : surplusPct >= 5 ? 'emerald' : 'neutral'}
                >
                  {surplusPct > 10 ? 'High Surplus' : surplusPct >= 5 ? 'Lean Optimal' : 'Minimal'}
                </Badge>
                <span className="text-sm font-bold text-[#2563EB] tabular-nums w-12 text-right">
                  +{surplusPct.toFixed(1)}%
                </span>
              </div>
            </div>
            <input
              type="range"
              className="silycaly-slider"
              min={2}
              max={20}
              step={0.5}
              value={surplusPct}
              onChange={(e) => setSurplusPct(parseFloat(e.target.value))}
            />
            <div className="flex justify-between text-[11px] text-[#64748B] tabular-nums">
              <span>2% (Recomp)</span>
              <span className="font-semibold text-[#16A34A]">Recommended: 5–10%</span>
              <span>20% (Bulk)</span>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Button onClick={saveAdjustments} disabled={!dirty || saving} className="flex-1">
              {saving ? 'Saving...' : dirty ? 'Apply & Save Adjustments' : 'All Adjustments Saved'}
            </Button>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-6">
          <div className="mb-3">
            <h2 className="text-base font-bold text-[#102A56]">Energy Targets Visualization</h2>
            <p className="text-xs text-[#64748B]">Live comparison against BMR resting expenditure</p>
          </div>
          <CalorieComparisonChart summary={preview} height={240} />
        </Card>
      </div>

      {/* Transparent Formula Breakdown */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#102A56]">
          <Flame className="h-4 w-4 text-[#2563EB]" />
          Exact Calculation Breakdown ({profile.sex === 'male' ? 'Male' : 'Female'} · Mifflin-St
          Jeor)
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
          <div className="rounded-xl border border-[#DBEAFE] bg-[#F8FAFC] p-4 space-y-1.5">
            <p className="text-[#64748B] font-semibold">1. Basal Metabolic Rate (BMR)</p>
            <p className="font-mono text-[#172033] leading-relaxed">
              (10 × {profile.weight_kg.toFixed(1)}) + (6.25 × {profile.height_cm.toFixed(1)}) − (5 ×{' '}
              {profile.age}) {profile.sex === 'male' ? '+ 5' : '− 161'}
            </p>
            <p className="text-lg font-bold text-[#102A56] tabular-nums pt-1">
              {formatNumber(preview.bmr)} kcal / day
            </p>
          </div>

          <div className="rounded-xl border border-[#DBEAFE] bg-[#F8FAFC] p-4 space-y-1.5">
            <p className="text-[#64748B] font-semibold">2. Non-Exercise TDEE (NEAT)</p>
            <p className="font-mono text-[#172033] leading-relaxed">
              {formatNumber(preview.bmr)} × {preview.energy.activity_multiplier} (
              {preview.energy.activity_label})
            </p>
            <p className="text-lg font-bold text-[#102A56] tabular-nums pt-1">
              {formatNumber(preview.energy.non_exercise_tdee)} kcal / day
            </p>
          </div>

          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 space-y-1.5">
            <p className="text-[#2563EB] font-semibold">3. Total TDEE (+ Avg Exercise)</p>
            <p className="font-mono text-[#172033] leading-relaxed">
              {formatNumber(preview.energy.non_exercise_tdee)} + (
              {formatNumber(profile.weekly_exercise_calories)} ÷ 7)
            </p>
            <p className="text-lg font-bold text-[#2563EB] tabular-nums pt-1">
              {formatNumber(preview.energy.tdee)} kcal / day
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2 text-xs text-[#64748B]">
          <Info className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
          <span>{preview.disclaimer}</span>
        </div>
      </Card>

      <SafetyAlertList warnings={preview.warnings} />
    </div>
  );
};
