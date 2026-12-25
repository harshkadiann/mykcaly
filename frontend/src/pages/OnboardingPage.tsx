import React, { useEffect, useState } from 'react';
import { Activity, ArrowRight, Flame, Info, Save, ShieldCheck, Target, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { BRAND_NAME } from '../lib/brand';
import { cmToFeetInches, feetInchesToCm, kgToLb, lbToKg } from '../lib/units';
import type { ActivityLevel, CalculationSummary, GoalType, Sex, UnitSystem } from '../types';
import { Badge, Button, Card, Input, SafetyAlertList, SectionHeader } from '../components/ui';

export const OnboardingPage: React.FC = () => {
  const {
    profile,
    profileExists,
    settings,
    activityMeta,
    saveProfile,
    updateSettings,
    navigate,
    toast,
  } = useApp();

  const [unit, setUnit] = useState<UnitSystem>(settings.unit_system);
  const [name, setName] = useState(profile?.name || '');
  const [age, setAge] = useState(profile ? String(profile.age) : '29');
  const [sex, setSex] = useState<Sex>(profile?.sex || 'male');

  const [heightCm, setHeightCm] = useState(profile ? String(Math.round(profile.height_cm)) : '178');
  const [weightInput, setWeightInput] = useState(
    profile
      ? String(
          settings.unit_system === 'imperial'
            ? kgToLb(profile.weight_kg).toFixed(1)
            : profile.weight_kg.toFixed(1)
        )
      : settings.unit_system === 'imperial'
        ? '176.0'
        : '80.0'
  );
  const [targetWeightInput, setTargetWeightInput] = useState(
    profile
      ? String(
          settings.unit_system === 'imperial'
            ? kgToLb(profile.target_weight_kg).toFixed(1)
            : profile.target_weight_kg.toFixed(1)
        )
      : settings.unit_system === 'imperial'
        ? '163.0'
        : '74.0'
  );

  const initFI = cmToFeetInches(profile?.height_cm || 178);
  const [feet, setFeet] = useState(String(initFI.feet));
  const [inches, setInches] = useState(String(initFI.inches));

  const [weeklyEx, setWeeklyEx] = useState(
    profile ? String(Math.round(profile.weekly_exercise_calories)) : '1800'
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile?.activity_level || 'lightly_active'
  );
  const [selectedGoal, setSelectedGoal] = useState<GoalType>(profile?.selected_goal || 'fat_loss');

  const [preview, setPreview] = useState<CalculationSummary | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleUnitSwitch = (nextUnit: UnitSystem) => {
    if (nextUnit === unit) return;
    if (nextUnit === 'imperial') {
      const h = parseFloat(heightCm) || 178;
      const fi = cmToFeetInches(h);
      setFeet(String(fi.feet));
      setInches(String(fi.inches));
      const w = parseFloat(weightInput);
      if (!isNaN(w)) setWeightInput(kgToLb(w).toFixed(1));
      const tw = parseFloat(targetWeightInput);
      if (!isNaN(tw)) setTargetWeightInput(kgToLb(tw).toFixed(1));
    } else {
      const f = parseFloat(feet) || 5;
      const inc = parseFloat(inches) || 10;
      setHeightCm(String(Math.round(feetInchesToCm(f, inc))));
      const w = parseFloat(weightInput);
      if (!isNaN(w)) setWeightInput(lbToKg(w).toFixed(1));
      const tw = parseFloat(targetWeightInput);
      if (!isNaN(tw)) setTargetWeightInput(lbToKg(tw).toFixed(1));
    }
    setUnit(nextUnit);
  };

  const getCanonicalValues = () => {
    const parsedAge = parseInt(age, 10);
    const parsedHeight =
      unit === 'imperial'
        ? feetInchesToCm(parseFloat(feet) || 0, parseFloat(inches) || 0)
        : parseFloat(heightCm);
    const parsedWeight =
      unit === 'imperial' ? lbToKg(parseFloat(weightInput)) : parseFloat(weightInput);
    const parsedTarget =
      unit === 'imperial' ? lbToKg(parseFloat(targetWeightInput)) : parseFloat(targetWeightInput);
    const parsedEx = parseFloat(weeklyEx) || 0;

    return { parsedAge, parsedHeight, parsedWeight, parsedTarget, parsedEx };
  };

  useEffect(() => {
    const { parsedAge, parsedHeight, parsedWeight, parsedTarget, parsedEx } = getCanonicalValues();
    if (
      isNaN(parsedAge) ||
      parsedAge < 14 ||
      parsedAge > 100 ||
      isNaN(parsedHeight) ||
      parsedHeight < 100 ||
      parsedHeight > 250 ||
      isNaN(parsedWeight) ||
      parsedWeight < 30 ||
      parsedWeight > 300 ||
      isNaN(parsedTarget) ||
      parsedTarget < 30 ||
      parsedTarget > 300 ||
      parsedEx < 0 ||
      parsedEx > 25000
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      api
        .previewCalculations({
          age: parsedAge,
          sex,
          height_cm: parsedHeight,
          weight_kg: parsedWeight,
          target_weight_kg: parsedTarget,
          weekly_exercise_calories: parsedEx,
          activity_level: activityLevel,
          selected_goal: selectedGoal,
          deficit_pct: settings.deficit_pct,
          surplus_pct: settings.surplus_pct,
        })
        .then(setPreview)
        .catch(() => undefined);
    }, 180);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [age, sex, heightCm, feet, inches, weightInput, targetWeightInput, weeklyEx, activityLevel, selectedGoal, unit, settings.deficit_pct, settings.surplus_pct]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const { parsedAge, parsedHeight, parsedWeight, parsedTarget, parsedEx } = getCanonicalValues();

    if (isNaN(parsedAge) || parsedAge < 14 || parsedAge > 100) {
      setFormError('Please enter a valid age between 14 and 100 years.');
      return;
    }
    if (isNaN(parsedHeight) || parsedHeight < 100 || parsedHeight > 250) {
      setFormError('Please enter a valid height between 100 cm and 250 cm.');
      return;
    }
    if (isNaN(parsedWeight) || parsedWeight < 30 || parsedWeight > 300) {
      setFormError('Please enter a valid current weight (30–300 kg).');
      return;
    }
    if (isNaN(parsedTarget) || parsedTarget < 30 || parsedTarget > 300) {
      setFormError('Please enter a valid target weight (30–300 kg).');
      return;
    }
    if (isNaN(parsedEx) || parsedEx < 0 || parsedEx > 25000) {
      setFormError('Weekly exercise calories must be between 0 and 25,000 kcal.');
      return;
    }

    setSaving(true);
    try {
      if (unit !== settings.unit_system) {
        await updateSettings({ unit_system: unit });
      }
      await saveProfile({
        name: name.trim() || 'Athlete',
        age: parsedAge,
        sex,
        height_cm: parsedHeight,
        weight_kg: parsedWeight,
        target_weight_kg: parsedTarget,
        weekly_exercise_calories: parsedEx,
        activity_level: activityLevel,
        selected_goal: selectedGoal,
      });
      toast(profileExists ? 'Profile updated & recalculated.' : `Profile created! Welcome to ${BRAND_NAME}.`);
      navigate('dashboard');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={profileExists ? 'Edit Profile & Inputs' : 'Profile Setup'}
        subtitle="Configure your baseline metrics for Mifflin-St Jeor BMR and non-exercise TDEE modeling."
        action={
          <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1 shadow-xs">
            {(['metric', 'imperial'] as UnitSystem[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => handleUnitSwitch(u)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  unit === u
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#64748B] hover:text-[#0B1F44]'
                }`}
              >
                {u === 'metric' ? 'Metric (kg, cm)' : 'Imperial (lb, ft)'}
              </button>
            ))}
          </div>
        }
      />

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Form */}
        <div className="space-y-5 lg:col-span-7">
          <Card className="p-6 space-y-5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0B1F44]">
              <User className="h-4 w-4 text-[#2563EB]" />
              Personal & Body Metrics
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="profile-name"
                label="Display Name"
                placeholder="e.g. Alex"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                id="profile-age"
                label="Age (years)"
                type="number"
                min={14}
                max={100}
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#172B4D]">
                Biological Sex <span className="font-normal text-[#64748B]">(required for Mifflin-St Jeor)</span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(['male', 'female'] as Sex[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSex(option)}
                    className={`rounded-xl border px-4 py-3 text-sm font-semibold capitalize transition-all cursor-pointer ${
                      sex === option
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] shadow-xs'
                        : 'border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#BFDBFE] hover:text-[#0B1F44]'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            {unit === 'metric' ? (
              <Input
                id="height-cm"
                label="Height (cm)"
                type="number"
                step="0.5"
                min={100}
                max={250}
                required
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
              />
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <Input
                  id="height-ft"
                  label="Height (feet)"
                  type="number"
                  min={3}
                  max={8}
                  required
                  value={feet}
                  onChange={(e) => setFeet(e.target.value)}
                />
                <Input
                  id="height-in"
                  label="Height (inches)"
                  type="number"
                  min={0}
                  max={11}
                  required
                  value={inches}
                  onChange={(e) => setInches(e.target.value)}
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="current-weight"
                label={`Current Weight (${unit === 'metric' ? 'kg' : 'lb'})`}
                type="number"
                step="0.1"
                required
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
              />
              <Input
                id="target-weight"
                label={`Target Weight (${unit === 'metric' ? 'kg' : 'lb'})`}
                type="number"
                step="0.1"
                required
                value={targetWeightInput}
                onChange={(e) => setTargetWeightInput(e.target.value)}
              />
            </div>
          </Card>

          <Card className="p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0B1F44]">
                <Activity className="h-4 w-4 text-[#2563EB]" />
                Activity & Weekly Exercise
              </div>
              <Badge tone="blue">No Double-Counting</Badge>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E3A8A] leading-relaxed">
              <Info className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
              <span>
                Select your daily activity level based on <strong>non-exercise movement only</strong>{' '}
                (your job, walking, chores). Planned workouts are added separately below as{' '}
                <code className="rounded bg-white px-1 py-0.5 text-[#2563EB]">Weekly Exercise ÷ 7</code>.
              </span>
            </div>

            <div className="space-y-2">
              {activityMeta.map((lvl) => {
                const active = activityLevel === lvl.value;
                return (
                  <button
                    key={lvl.value}
                    type="button"
                    onClick={() => setActivityLevel(lvl.value)}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#2563EB] bg-[#EFF6FF]'
                        : 'border-[#E2E8F0] bg-white hover:border-[#BFDBFE] hover:bg-[#F5F9FF]'
                    }`}
                  >
                    <div>
                      <p className={`text-sm font-semibold ${active ? 'text-[#0B1F44]' : 'text-[#172B4D]'}`}>
                        {lvl.label}
                      </p>
                      <p className="mt-0.5 text-xs text-[#64748B]">{lvl.description}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-2 py-0.5 text-xs font-mono font-semibold tabular-nums ${
                        active ? 'bg-[#2563EB] text-white' : 'bg-[#F5F9FF] text-[#64748B] border border-[#E2E8F0]'
                      }`}
                    >
                      ×{lvl.multiplier}
                    </span>
                  </button>
                );
              })}
            </div>

            <Input
              id="weekly-exercise"
              label="Weekly Exercise Calories Burned (kcal / week)"
              type="number"
              min={0}
              max={25000}
              step={50}
              value={weeklyEx}
              onChange={(e) => setWeeklyEx(e.target.value)}
              hint={`Adds ~${Math.round((parseFloat(weeklyEx) || 0) / 7)} kcal/day average. Smartwatches often overestimate — be conservative.`}
            />
          </Card>

          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0B1F44]">
              <Target className="h-4 w-4 text-[#2563EB]" />
              Primary Goal Focus
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  { id: 'fat_loss', title: 'Fat Loss', desc: '15–20% deficit' },
                  { id: 'maintenance', title: 'Maintenance', desc: 'Hold steady at TDEE' },
                  { id: 'muscle_gain', title: 'Muscle Gain', desc: '5–10% lean surplus' },
                ] as { id: GoalType; title: string; desc: string }[]
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGoal(g.id)}
                  className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    selectedGoal === g.id
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#0B1F44]'
                      : 'border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#BFDBFE] hover:bg-[#F5F9FF]'
                  }`}
                >
                  <div className="text-sm font-bold">{g.title}</div>
                  <div className="mt-0.5 text-[11px] text-[#64748B]">{g.desc}</div>
                </button>
              ))}
            </div>
          </Card>

          {formError && (
            <div className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-4 py-3 text-sm font-medium text-[#92400E]">
              {formError}
            </div>
          )}

          <div className="flex items-center gap-3">
            <Button type="submit" size="lg" disabled={saving} className="w-full sm:w-auto">
              {profileExists ? <Save className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
              {saving ? 'Calculating...' : profileExists ? 'Save Profile & Recalculate' : 'Save & View Dashboard'}
            </Button>
            {profileExists && (
              <Button type="button" variant="secondary" onClick={() => navigate('dashboard')}>
                Cancel
              </Button>
            )}
          </div>
        </div>

        {/* Right: Live Calculation Preview */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 space-y-4">
            <Card className="p-6 border-[#BFDBFE] bg-[#EFF6FF]/65">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  <Flame className="h-4 w-4" />
                  Live Estimate Preview
                </span>
                <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
              </div>

              {preview ? (
                <div className="mt-5 space-y-5">
                  <div>
                    <p className="text-xs font-medium text-[#64748B]">Recommended Daily Intake</p>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-4xl font-bold text-[#0B1F44] tabular-nums">
                        {preview.recommended_calories.toLocaleString()}
                      </span>
                      <span className="text-sm font-medium text-[#64748B]">kcal/day</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl bg-white border border-[#DBEAFE] p-3">
                      <p className="text-[11px] font-medium text-[#64748B]">BMR</p>
                      <p className="mt-1 text-base font-bold text-[#0B1F44] tabular-nums">
                        {preview.bmr.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#DBEAFE] p-3">
                      <p className="text-[11px] font-medium text-[#64748B]">TDEE</p>
                      <p className="mt-1 text-base font-bold text-[#2563EB] tabular-nums">
                        {preview.energy.tdee.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#DBEAFE] p-3">
                      <p className="text-[11px] font-medium text-[#64748B]">BMI</p>
                      <p className="mt-1 text-base font-bold text-[#0B1F44] tabular-nums">
                        {preview.bmi.value}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-[#DBEAFE] pt-4 text-xs">
                    <div className="flex justify-between text-[#64748B]">
                      <span>Base Non-Exercise (BMR × {preview.energy.activity_multiplier})</span>
                      <span className="font-semibold text-[#172B4D] tabular-nums">
                        {preview.energy.non_exercise_tdee.toLocaleString()} kcal
                      </span>
                    </div>
                    <div className="flex justify-between text-[#64748B]">
                      <span>Avg Daily Exercise Burn</span>
                      <span className="font-semibold text-[#2563EB] tabular-nums">
                        +{preview.energy.avg_daily_exercise_calories.toLocaleString()} kcal
                      </span>
                    </div>
                    <div className="flex justify-between font-bold text-[#0B1F44] pt-2 border-t border-[#DBEAFE]">
                      <span>Estimated Total TDEE</span>
                      <span className="tabular-nums">{preview.energy.tdee.toLocaleString()} kcal</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="rounded-xl bg-white border border-[#DBEAFE] p-2.5 text-center">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">Protein</p>
                      <p className="mt-0.5 text-sm font-bold text-[#0B1F44] tabular-nums">
                        {preview.macros.protein_g}g
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#DBEAFE] p-2.5 text-center">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#172B4D]">Carbs</p>
                      <p className="mt-0.5 text-sm font-bold text-[#0B1F44] tabular-nums">
                        {preview.macros.carbs_g}g
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-[#DBEAFE] p-2.5 text-center">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">Fat</p>
                      <p className="mt-0.5 text-sm font-bold text-[#0B1F44] tabular-nums">
                        {preview.macros.fat_g}g
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-xs text-[#64748B]">
                  Enter valid measurements to preview your live metabolic calculations.
                </p>
              )}
            </Card>

            {preview && preview.warnings.length > 0 && (
              <SafetyAlertList warnings={preview.warnings} compact />
            )}
          </div>
        </div>
      </form>
    </div>
  );
};
