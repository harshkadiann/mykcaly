import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { formatLongDate, formatNumber, shiftISODate, todayISO } from '../lib/format';
import type { FoodPreset, FoodsResponse, MealType } from '../types';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  ProgressBar,
  ProgressRing,
  SectionHeader,
  Select,
} from '../components/ui';

const MEAL_TYPES: { id: MealType; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snack', label: 'Snack' },
];

export const FoodTrackerPage: React.FC = () => {
  const { summary, refreshTodayFoods, toast } = useApp();
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [daily, setDaily] = useState<FoodsResponse | null>(null);
  const [loadingDay, setLoadingDay] = useState(false);

  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [foodName, setFoodName] = useState('');
  const [servingSize, setServingSize] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [presetQuery, setPresetQuery] = useState('');
  const [presets, setPresets] = useState<FoodPreset[]>([]);
  const [showPresets, setShowPresets] = useState(false);

  const loadDay = useCallback(async (dateStr: string) => {
    setLoadingDay(true);
    try {
      const data = await api.getFoods(dateStr);
      setDaily(data);
    } catch {
      toast('Could not load food logs.', 'error');
    } finally {
      setLoadingDay(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadDay(selectedDate);
  }, [selectedDate, loadDay]);

  useEffect(() => {
    if (!showPresets) return;
    api
      .getFoodPresets(presetQuery)
      .then((r) => setPresets(r.presets))
      .catch(() => undefined);
  }, [presetQuery, showPresets]);

  const applyPreset = (p: FoodPreset) => {
    setFoodName(p.food_name);
    setServingSize(p.serving_size);
    setCalories(String(p.calories));
    setProtein(String(p.protein_g));
    setCarbs(String(p.carbs_g));
    setFat(String(p.fat_g));
    setShowPresets(false);
    toast(`Filled "${p.food_name}" — adjust serving or click Add.`, 'info');
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const kcal = parseFloat(calories);
    if (!foodName.trim() || !servingSize.trim() || isNaN(kcal) || kcal < 0) {
      toast('Please provide food name, serving size, and valid calories.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await api.addFood({
        logged_date: selectedDate,
        meal_type: mealType,
        food_name: foodName.trim(),
        serving_size: servingSize.trim(),
        calories: kcal,
        protein_g: parseFloat(protein) || 0,
        carbs_g: parseFloat(carbs) || 0,
        fat_g: parseFloat(fat) || 0,
      });
      setFoodName('');
      setServingSize('');
      setCalories('');
      setProtein('');
      setCarbs('');
      setFat('');
      await loadDay(selectedDate);
      if (selectedDate === todayISO()) await refreshTodayFoods();
      toast('Food item logged.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to log food item.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteFood(id);
      await loadDay(selectedDate);
      if (selectedDate === todayISO()) await refreshTodayFoods();
      toast('Food item removed.', 'info');
    } catch {
      toast('Failed to delete food item.', 'error');
    }
  };

  const targets = daily?.targets || {
    calories: summary?.recommended_calories ?? 2000,
    protein_g: summary?.macros.protein_g ?? 150,
    carbs_g: summary?.macros.carbs_g ?? 200,
    fat_g: summary?.macros.fat_g ?? 65,
  };
  const totals = daily?.totals || {
    calories: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    by_meal: { breakfast: 0, lunch: 0, dinner: 0, snack: 0 },
  };
  const remaining = daily?.remaining || {
    calories: targets.calories - totals.calories,
    protein_g: targets.protein_g - totals.protein_g,
    carbs_g: targets.carbs_g - totals.carbs_g,
    fat_g: targets.fat_g - totals.fat_g,
  };

  const autoCalcCalories = () => {
    const p = parseFloat(protein) || 0;
    const c = parseFloat(carbs) || 0;
    const f = parseFloat(fat) || 0;
    const calc = Math.round(p * 4 + c * 4 + f * 9);
    if (calc > 0) setCalories(String(calc));
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Daily Food Tracker"
        subtitle="Optional daily logging to stay aligned with your calorie and macronutrient targets."
        action={
          <div className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white p-1 shadow-xs">
            <button
              onClick={() => setSelectedDate(shiftISODate(selectedDate, -1))}
              className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB] cursor-pointer"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-xs font-semibold text-[#0B1F44] px-2 outline-none cursor-pointer"
            />
            <button
              onClick={() => setSelectedDate(shiftISODate(selectedDate, 1))}
              className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB] cursor-pointer"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        }
      />

      {/* Daily Progress Overview */}
      <Card className="p-6 bg-gradient-to-br from-[#EFF6FF]/60 via-white to-white border-[#DBEAFE]">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 flex items-center justify-around gap-4">
            <ProgressRing
              value={totals.calories}
              max={targets.calories}
              size={134}
              color={remaining.calories < 0 ? '#F59E0B' : '#2563EB'}
              centerTop={formatNumber(totals.calories)}
              centerBottom={`/ ${formatNumber(targets.calories)}`}
            />
            <div className="space-y-2.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Remaining Calories
                </p>
                <p
                  className={`text-2xl font-bold tabular-nums ${
                    remaining.calories < 0 ? 'text-[#D97706]' : 'text-[#0B1F44]'
                  }`}
                >
                  {remaining.calories < 0
                    ? `${formatNumber(Math.abs(remaining.calories))} over`
                    : `${formatNumber(remaining.calories)} kcal`}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Remaining Protein
                </p>
                <p
                  className={`text-base font-bold tabular-nums ${
                    remaining.protein_g <= 0 ? 'text-[#16A34A]' : 'text-[#2563EB]'
                  }`}
                >
                  {remaining.protein_g <= 0
                    ? 'Goal reached!'
                    : `${remaining.protein_g.toFixed(1)} g left`}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {[
              {
                label: 'Protein',
                consumed: totals.protein_g,
                target: targets.protein_g,
                left: remaining.protein_g,
                color: totals.protein_g >= targets.protein_g ? 'bg-[#16A34A]' : 'bg-[#2563EB]',
              },
              {
                label: 'Carbohydrates',
                consumed: totals.carbs_g,
                target: targets.carbs_g,
                left: remaining.carbs_g,
                color: 'bg-[#0B1F44]',
              },
              {
                label: 'Fat',
                consumed: totals.fat_g,
                target: targets.fat_g,
                left: remaining.fat_g,
                color: 'bg-[#60A5FA]',
              },
            ].map((m) => (
              <div key={m.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#172B4D]">{m.label}</span>
                  <span className="tabular-nums text-[#64748B]">
                    <strong className="text-[#0B1F44]">{m.consumed.toFixed(1)}g</strong> / {m.target}g
                    <span className="ml-2">
                      ({m.left < 0 ? `${Math.abs(m.left).toFixed(1)}g over` : `${m.left.toFixed(1)}g left`})
                    </span>
                  </span>
                </div>
                <ProgressBar value={m.consumed} max={m.target} colorClass={m.color} />
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Add Food + Daily Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#0B1F44]">Add Food Entry</h2>
              <p className="text-xs text-[#64748B]">{formatLongDate(selectedDate)}</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowPresets((v) => !v)}
            >
              <Search className="h-3.5 w-3.5" />
              Presets
            </Button>
          </div>

          {showPresets && (
            <div className="rounded-xl border border-[#BFDBFE] bg-[#F5F9FF] p-3 space-y-2.5">
              <input
                type="text"
                placeholder="Search common foods (e.g. eggs, oats, salmon)..."
                value={presetQuery}
                onChange={(e) => setPresetQuery(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#0B1F44] placeholder-[#94A3B8] outline-none focus:border-[#2563EB]"
              />
              <div className="max-h-48 overflow-y-auto space-y-1">
                {presets.map((p) => (
                  <button
                    key={p.food_name}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-white hover:shadow-xs cursor-pointer transition-colors"
                  >
                    <div>
                      <p className="font-semibold text-[#0B1F44]">{p.food_name}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {p.serving_size} · P {p.protein_g} · C {p.carbs_g} · F {p.fat_g}
                      </p>
                    </div>
                    <span className="font-bold text-[#2563EB] tabular-nums shrink-0 ml-2">
                      {p.calories} kcal
                    </span>
                  </button>
                ))}
                {presets.length === 0 && (
                  <p className="py-3 text-center text-xs text-[#64748B]">No matching presets.</p>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleAdd} className="space-y-3.5">
            <Select
              id="meal-type"
              label="Meal"
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
            >
              {MEAL_TYPES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </Select>

            <Input
              id="food-name"
              label="Food Name"
              required
              placeholder="e.g. Grilled Chicken Breast"
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
            />

            <div className="grid grid-cols-2 gap-3">
              <Input
                id="serving-size"
                label="Serving Size"
                required
                placeholder="e.g. 150g cooked"
                value={servingSize}
                onChange={(e) => setServingSize(e.target.value)}
              />
              <Input
                id="food-kcal"
                label="Calories (kcal)"
                type="number"
                min={0}
                step="1"
                required
                placeholder="248"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <Input
                id="food-protein"
                label="Protein (g)"
                type="number"
                min={0}
                step="0.1"
                placeholder="0"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
              />
              <Input
                id="food-carbs"
                label="Carbs (g)"
                type="number"
                min={0}
                step="0.1"
                placeholder="0"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
              />
              <Input
                id="food-fat"
                label="Fat (g)"
                type="number"
                min={0}
                step="0.1"
                placeholder="0"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={autoCalcCalories}
                className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
              >
                <Sparkles className="h-3 w-3" />
                Auto-calc calories from macros
              </button>
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              <Plus className="h-4 w-4" />
              {submitting ? 'Logging...' : 'Log Food Item'}
            </Button>
          </form>
        </Card>

        {/* Entries List */}
        <div className="lg:col-span-7 space-y-4">
          {loadingDay ? (
            <Card className="p-8 text-center text-sm text-[#64748B]">Loading daily log...</Card>
          ) : !daily || daily.entries.length === 0 ? (
            <EmptyState
              icon={<Utensils className="h-5 w-5" />}
              title={`No meals logged for ${formatLongDate(selectedDate)}`}
              description="Use the form or quick Presets picker to log your meals and monitor remaining daily calories and protein."
            />
          ) : (
            MEAL_TYPES.map((mt) => {
              const items = daily.entries.filter((e) => e.meal_type === mt.id);
              if (items.length === 0) return null;
              return (
                <Card key={mt.id} className="overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-3 border-b border-[#E2E8F0] bg-[#F5F9FF]">
                    <span className="text-sm font-bold text-[#0B1F44]">{mt.label}</span>
                    <Badge tone="blue">{formatNumber(totals.by_meal[mt.id])} kcal</Badge>
                  </div>
                  <div className="divide-y divide-[#E2E8F0]">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#F5F9FF] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0B1F44] truncate">
                            {item.food_name}
                          </p>
                          <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                            {item.serving_size} ·{' '}
                            <span className="font-semibold text-[#2563EB]">P {item.protein_g}g</span> ·{' '}
                            <span className="font-semibold text-[#0B1F44]">C {item.carbs_g}g</span> ·{' '}
                            <span className="font-medium text-[#64748B]">F {item.fat_g}g</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-sm font-bold text-[#0B1F44] tabular-nums">
                            {formatNumber(item.calories)} kcal
                          </span>
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#FFFBEB] hover:text-[#D97706] transition-colors cursor-pointer"
                            title="Delete food entry"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
