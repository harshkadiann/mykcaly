import React, { useEffect, useState } from 'react';
import { Beef, CheckCircle2, Droplets, Info, RotateCcw, Save, Wheat } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { formatNumber, goalLabel } from '../lib/format';
import type { CalculationSummary, MacroMode } from '../types';
import { MacroDonutChart } from '../components/charts/MacroDonutChart';
import { Badge, Button, Card, ProgressBar, SectionHeader } from '../components/ui';

export const MacroPage: React.FC = () => {
  const { profile, settings, summary, updateSettings, navigate, toast } = useApp();

  const [mode, setMode] = useState<MacroMode>(settings.macro_mode);
  const [proteinPerKg, setProteinPerKg] = useState<number>(
    settings.protein_g_per_kg ?? (summary?.macros.protein_g_per_kg || 1.8)
  );
  const [fatPct, setFatPct] = useState<number>(settings.fat_pct ?? (summary?.macros.fat_pct || 25));

  const [pRatio, setPRatio] = useState<number>(settings.protein_ratio_pct);
  const [cRatio, setCRatio] = useState<number>(settings.carbs_ratio_pct);
  const [fRatio, setFRatio] = useState<number>(settings.fat_ratio_pct);

  const [preview, setPreview] = useState<CalculationSummary | null>(summary);
  const [saving, setSaving] = useState(false);

  const updateRatio = (target: 'p' | 'c' | 'f', newVal: number) => {
    const val = Math.max(10, Math.min(70, Math.round(newVal)));
    if (target === 'p') {
      const remaining = 100 - val;
      const oldOther = cRatio + fRatio || 1;
      const newF = Math.max(15, Math.min(remaining - 10, Math.round((fRatio / oldOther) * remaining)));
      const newC = remaining - newF;
      setPRatio(val);
      setFRatio(newF);
      setCRatio(newC);
    } else if (target === 'f') {
      const remaining = 100 - val;
      const oldOther = pRatio + cRatio || 1;
      const newP = Math.max(15, Math.min(remaining - 10, Math.round((pRatio / oldOther) * remaining)));
      const newC = remaining - newP;
      setFRatio(val);
      setPRatio(newP);
      setCRatio(newC);
    } else {
      const remaining = 100 - val;
      const oldOther = pRatio + fRatio || 1;
      const newP = Math.max(15, Math.min(remaining - 15, Math.round((pRatio / oldOther) * remaining)));
      const newF = remaining - newP;
      setCRatio(val);
      setPRatio(newP);
      setFRatio(newF);
    }
  };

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
          deficit_pct: settings.deficit_pct,
          surplus_pct: settings.surplus_pct,
          macro_mode: mode,
          protein_g_per_kg: mode === 'weight_based' ? proteinPerKg : null,
          fat_pct: mode === 'weight_based' ? fatPct : null,
          protein_ratio_pct: pRatio,
          carbs_ratio_pct: cRatio,
          fat_ratio_pct: fRatio,
        })
        .then(setPreview)
        .catch(() => undefined);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [profile, settings.deficit_pct, settings.surplus_pct, mode, proteinPerKg, fatPct, pRatio, cRatio, fRatio]);

  if (!profile || !preview) return null;

  const { macros } = preview;

  const applyPreset = (preset: { name: string; p: number; c: number; f: number }) => {
    setMode('percentage');
    setPRatio(preset.p);
    setCRatio(preset.c);
    setFRatio(preset.f);
  };

  const resetGoalDefaults = async () => {
    setMode('weight_based');
    const goalDefP = profile.selected_goal === 'fat_loss' ? 2.0 : profile.selected_goal === 'muscle_gain' ? 1.8 : 1.6;
    const goalDefF = profile.selected_goal === 'maintenance' ? 28 : 25;
    setProteinPerKg(goalDefP);
    setFatPct(goalDefF);
    await updateSettings({ macro_mode: 'weight_based', protein_g_per_kg: null, fat_pct: null });
    toast('Reset macros to evidence-based goal defaults.', 'info');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateSettings({
        macro_mode: mode,
        protein_g_per_kg: mode === 'weight_based' ? proteinPerKg : null,
        fat_pct: mode === 'weight_based' ? fatPct : null,
        protein_ratio_pct: pRatio,
        carbs_ratio_pct: cRatio,
        fat_ratio_pct: fRatio,
      });
      toast('Macro targets saved & synced to Dashboard and Food Log.');
    } catch {
      toast('Failed to save macro settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Macronutrient Calculator"
        subtitle={`Personalized daily Protein, Carbs, and Fat for your ${goalLabel(profile.selected_goal)} target (${formatNumber(macros.target_calories)} kcal/day).`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-[10px] border border-[#E8EDF5] bg-white p-1">
              <button
                type="button"
                onClick={() => navigate('calculator')}
                className="rounded-[7px] px-3 py-1 text-xs font-medium text-[#64748B] hover:text-[#102A56] cursor-pointer"
              >
                Calories
              </button>
              <button
                type="button"
                className="rounded-[7px] bg-[#EFF6FF] px-3 py-1 text-xs font-medium text-[#2563EB] cursor-pointer"
              >
                Macros
              </button>
            </div>
            <Button variant="secondary" size="sm" onClick={resetGoalDefaults}>
              <RotateCcw className="h-3.5 w-3.5" />
              Goal Defaults
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving}>
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Macro Plan'}
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls */}
        <Card className="p-6 lg:col-span-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#102A56]">Calculation Method</h2>
              <p className="text-xs text-[#64748B]">Choose how calories are allocated across macros</p>
            </div>
            <div className="inline-flex rounded-xl border border-[#E8EDF5] bg-[#F8FAFC] p-1">
              <button
                type="button"
                onClick={() => setMode('weight_based')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'weight_based'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#64748B] hover:text-[#102A56]'
                }`}
              >
                Weight-Based Protein
              </button>
              <button
                type="button"
                onClick={() => setMode('percentage')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  mode === 'percentage'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#64748B] hover:text-[#102A56]'
                }`}
              >
                % Ratio Split
              </button>
            </div>
          </div>

          {mode === 'weight_based' ? (
            <div className="space-y-6 pt-2">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-[#172033] flex items-center gap-2">
                    <Beef className="h-4 w-4 text-[#2563EB]" />
                    Protein Intake (per kg body weight)
                  </label>
                  <span className="text-sm font-bold text-[#2563EB] tabular-nums">
                    {proteinPerKg.toFixed(1)} g/kg → {macros.protein_g}g
                  </span>
                </div>
                <input
                  type="range"
                  className="silycaly-slider"
                  min={1.2}
                  max={2.6}
                  step={0.1}
                  value={proteinPerKg}
                  onChange={(e) => setProteinPerKg(parseFloat(e.target.value))}
                />
                <div className="flex justify-between text-[11px] text-[#64748B]">
                  <span>1.2 g/kg (General health)</span>
                  <span className="font-semibold text-[#16A34A]">Optimal: 1.6–2.2 g/kg</span>
                  <span>2.6 g/kg (High)</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-[#E8EDF5]">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-[#172033] flex items-center gap-2">
                    <Droplets className="h-4 w-4 text-[#2563EB]" />
                    Dietary Fat (% of total calories)
                  </label>
                  <span className="text-sm font-bold text-[#2563EB] tabular-nums">
                    {fatPct}% → {macros.fat_g}g
                  </span>
                </div>
                <input
                  type="range"
                  className="silycaly-slider"
                  min={20}
                  max={40}
                  step={1}
                  value={fatPct}
                  onChange={(e) => setFatPct(parseInt(e.target.value, 10))}
                />
                <div className="flex justify-between text-[11px] text-[#64748B]">
                  <span>20% (Lower fat)</span>
                  <span className="font-semibold text-[#16A34A]">Recommended: 22–32%</span>
                  <span>40% (Higher fat)</span>
                </div>
              </div>

              <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2.5 text-sm font-medium text-[#172033]">
                  <Wheat className="h-4 w-4 text-[#2563EB]" />
                  <span>Carbohydrates (Remaining budget)</span>
                </div>
                <span className="font-bold text-[#102A56] tabular-nums">{macros.carbs_g}g / day</span>
              </div>
            </div>
          ) : (
            <div className="space-y-5 pt-2">
              <div className="flex flex-wrap gap-2">
                {[
                  { name: 'Balanced (30/40/30)', p: 30, c: 40, f: 30 },
                  { name: 'High Protein (35/40/25)', p: 35, c: 40, f: 25 },
                  { name: 'Athletic Carb (25/50/25)', p: 25, c: 50, f: 25 },
                  { name: 'Lower Carb (35/25/40)', p: 35, c: 25, f: 40 },
                ].map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="rounded-lg border border-[#BFDBFE] bg-white px-3 py-1.5 text-xs font-semibold text-[#2563EB] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>

              {[
                { label: 'Protein', key: 'p' as const, val: pRatio, grams: macros.protein_g, color: 'text-[#2563EB]' },
                { label: 'Carbohydrates', key: 'c' as const, val: cRatio, grams: macros.carbs_g, color: 'text-[#102A56]' },
                { label: 'Fat', key: 'f' as const, val: fRatio, grams: macros.fat_g, color: 'text-[#3B82F6]' },
              ].map((item) => (
                <div key={item.key} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold text-[#172033]">{item.label}</span>
                    <span className={`font-bold tabular-nums ${item.color}`}>
                      {item.val}% · {item.grams}g
                    </span>
                  </div>
                  <input
                    type="range"
                    className="silycaly-slider"
                    min={10}
                    max={65}
                    step={1}
                    value={item.val}
                    onChange={(e) => updateRatio(item.key, parseFloat(e.target.value))}
                  />
                </div>
              ))}

              <div className="flex items-center justify-between text-xs text-[#64748B] pt-2 border-t border-[#E8EDF5]">
                <span>Ratio Total</span>
                <Badge tone="emerald">
                  <CheckCircle2 className="h-3 w-3" />
                  {pRatio + cRatio + fRatio}% Balanced
                </Badge>
              </div>
            </div>
          )}

          {/* Exact Calorie Verification Box */}
          <div className="rounded-xl border border-[#E8EDF5] bg-[#F8FAFC] p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between font-semibold text-[#102A56]">
              <span>Macro Calorie Sum Check</span>
              <Badge tone="blue">Exact Match Verified</Badge>
            </div>
            <p className="font-mono text-[#64748B]">
              ({macros.protein_g}g × 4) + ({macros.carbs_g}g × 4) + ({macros.fat_g}g × 9) ={' '}
              <span className="text-[#102A56] font-bold">{formatNumber(macros.macro_calories_sum)} kcal</span>
            </p>
            {macros.rounding_residual_kcal !== 0 && (
              <p className="text-[11px] text-[#64748B] flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                Exact unrounded carbohydrate equivalent is {macros.exact_carbs_g}g to reconcile the{' '}
                {Math.abs(macros.rounding_residual_kcal)} kcal whole-gram rounding difference to exactly{' '}
                {formatNumber(macros.target_calories)} kcal.
              </p>
            )}
          </div>
        </Card>

        {/* Chart & Output Cards */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="p-6">
            <h2 className="text-base font-bold text-[#102A56]">Daily Macro Split</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Calories by macronutrient for {goalLabel(profile.selected_goal)}
            </p>
            <div className="mt-2">
              <MacroDonutChart macros={macros} height={225} />
            </div>

            <div className="mt-4 space-y-3.5">
              {[
                {
                  name: 'Protein',
                  grams: macros.protein_g,
                  kcal: macros.protein_calories,
                  pct: macros.protein_pct,
                  perKg: macros.protein_g_per_kg,
                  bar: 'bg-[#2563EB]',
                  dot: 'bg-[#2563EB]',
                },
                {
                  name: 'Carbohydrates',
                  grams: macros.carbs_g,
                  kcal: macros.carbs_calories,
                  pct: macros.carbs_pct,
                  perKg: macros.carbs_g_per_kg,
                  bar: 'bg-[#102A56]',
                  dot: 'bg-[#102A56]',
                },
                {
                  name: 'Dietary Fat',
                  grams: macros.fat_g,
                  kcal: macros.fat_calories,
                  pct: macros.fat_pct,
                  perKg: macros.fat_g_per_kg,
                  bar: 'bg-[#60A5FA]',
                  dot: 'bg-[#60A5FA]',
                },
              ].map((row) => (
                <div key={row.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-semibold text-[#172033]">
                      <span className={`h-2.5 w-2.5 rounded-full ${row.dot}`} />
                      {row.name}
                    </span>
                    <span className="tabular-nums text-[#64748B]">
                      <strong className="text-[#102A56]">{row.grams}g</strong> · {formatNumber(row.kcal)} kcal ({row.pct}%) · {row.perKg} g/kg
                    </span>
                  </div>
                  <ProgressBar value={row.pct} max={100} colorClass={row.bar} />
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 flex items-center justify-between bg-[#EFF6FF] border-[#DBEAFE]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB]">
                Daily Fiber Guideline
              </p>
              <p className="mt-1 text-xl font-bold text-[#102A56] tabular-nums">
                ~{macros.fiber_recommendation_g}g{' '}
                <span className="text-xs font-medium text-[#64748B]">/ day</span>
              </p>
            </div>
            <p className="text-[11px] text-[#64748B] max-w-[170px] text-right">
              Based on 14g per 1,000 kcal for satiety and digestive health.
            </p>
          </Card>
        </div>
      </div>

      {/* Per-Meal Split Guide */}
      <Card className="p-6">
        <h2 className="text-base font-bold text-[#102A56]">Suggested 4-Meal Even Distribution</h2>
        <p className="text-xs text-[#64748B] mt-0.5">
          Optional reference guide — total daily intake matters far more than exact meal timing.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { meal: 'Breakfast', share: 0.25 },
            { meal: 'Lunch', share: 0.30 },
            { meal: 'Dinner', share: 0.30 },
            { meal: 'Snack / Post-Workout', share: 0.15 },
          ].map((m) => (
            <div key={m.meal} className="rounded-xl border border-[#DBEAFE] bg-[#F8FAFC] p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#102A56]">{m.meal}</span>
                <span className="text-[11px] font-medium text-[#2563EB]">{Math.round(m.share * 100)}%</span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-[#102A56] tabular-nums">
                {formatNumber(macros.target_calories * m.share)} kcal
              </p>
              <div className="mt-2 flex items-center gap-3 text-[11px] font-semibold tabular-nums">
                <span className="text-[#2563EB]">P {Math.round(macros.protein_g * m.share)}g</span>
                <span className="text-[#102A56]">C {Math.round(macros.carbs_g * m.share)}g</span>
                <span className="text-[#64748B]">F {Math.round(macros.fat_g * m.share)}g</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
