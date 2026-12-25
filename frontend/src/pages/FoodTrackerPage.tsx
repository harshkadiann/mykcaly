import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coffee,
  Cookie,
  Moon,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { formatLongDate, formatNumber, shiftISODate, todayISO } from '../lib/format';
import type { FoodLogEntry, FoodPreset, FoodsResponse, MealType } from '../types';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  ProgressBar,
  ProgressRing,
  Select,
  Skeleton,
} from '../components/ui';

const MEAL_CONFIG: { id: MealType; label: string; icon: React.ReactNode; subtitle: string }[] = [
  {
    id: 'breakfast',
    label: 'Breakfast',
    subtitle: 'Morning fuel & start',
    icon: <Coffee className="h-4 w-4 text-[#2563EB]" strokeWidth={1.75} />,
  },
  {
    id: 'lunch',
    label: 'Lunch',
    subtitle: 'Midday nutrition',
    icon: <Sun className="h-4 w-4 text-[#2563EB]" strokeWidth={1.75} />,
  },
  {
    id: 'dinner',
    label: 'Dinner',
    subtitle: 'Evening meal',
    icon: <Moon className="h-4 w-4 text-[#102A56]" strokeWidth={1.75} />,
  },
  {
    id: 'snack',
    label: 'Snacks',
    subtitle: 'Between-meal additions',
    icon: <Cookie className="h-4 w-4 text-[#2563EB]" strokeWidth={1.75} />,
  },
];

export const FoodTrackerPage: React.FC = () => {
  const {
    summary,
    refreshTodayFoods,
    quickLogMeal,
    clearQuickLogMeal,
    toast,
  } = useApp();

  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [daily, setDaily] = useState<FoodsResponse | null>(null);
  const [loadingDay, setLoadingDay] = useState(false);

  // Modal state (supports both Add and Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [foodName, setFoodName] = useState('');
  const [servingSize, setServingSize] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Preset picker inside modal
  const [showPresets, setShowPresets] = useState(false);
  const [presetQuery, setPresetQuery] = useState('');
  const [presets, setPresets] = useState<FoodPreset[]>([]);

  const loadDay = useCallback(
    async (dateStr: string) => {
      setLoadingDay(true);
      try {
        const data = await api.getFoods(dateStr);
        setDaily(data);
      } catch {
        toast('Could not load food journal entries.', 'error');
      } finally {
        setLoadingDay(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    void loadDay(selectedDate);
  }, [selectedDate, loadDay]);

  const openAddModal = useCallback((meal: MealType = 'breakfast') => {
    setEditingId(null);
    setMealType(meal);
    setFoodName('');
    setServingSize('');
    setCalories('');
    setProtein('');
    setCarbs('');
    setFat('');
    setFormError(null);
    setShowPresets(false);
    setPresetQuery('');
    setModalOpen(true);
  }, []);

  const openEditModal = (entry: FoodLogEntry) => {
    setEditingId(entry.id);
    setMealType(entry.meal_type);
    setFoodName(entry.food_name);
    setServingSize(entry.serving_size);
    setCalories(String(entry.calories));
    setProtein(String(entry.protein_g));
    setCarbs(String(entry.carbs_g));
    setFat(String(entry.fat_g));
    setFormError(null);
    setShowPresets(false);
    setModalOpen(true);
  };

  // Handle quick-add trigger from Top Navigation or Dashboard
  useEffect(() => {
    if (quickLogMeal) {
      openAddModal(quickLogMeal);
      clearQuickLogMeal();
    }
  }, [quickLogMeal, openAddModal, clearQuickLogMeal]);

  useEffect(() => {
    if (!modalOpen || !showPresets) return;
    api
      .getFoodPresets(presetQuery)
      .then((r) => setPresets(r.presets))
      .catch(() => undefined);
  }, [modalOpen, showPresets, presetQuery]);

  const applyPreset = (p: FoodPreset) => {
    setFoodName(p.food_name);
    setServingSize(p.serving_size);
    setCalories(String(p.calories));
    setProtein(String(p.protein_g));
    setCarbs(String(p.carbs_g));
    setFat(String(p.fat_g));
    setShowPresets(false);
    setFormError(null);
  };

  const autoCalcCalories = () => {
    const p = parseFloat(protein) || 0;
    const c = parseFloat(carbs) || 0;
    const f = parseFloat(fat) || 0;
    const calc = Math.round(p * 4 + c * 4 + f * 9);
    if (calc > 0) setCalories(String(calc));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const kcal = parseFloat(calories);
    if (!foodName.trim()) {
      setFormError('Please enter a food name.');
      return;
    }
    if (!servingSize.trim()) {
      setFormError('Please specify a serving size (e.g. 150g, 1 cup).');
      return;
    }
    if (isNaN(kcal) || kcal < 0) {
      setFormError('Calories must be 0 or higher.');
      return;
    }

    const payload = {
      logged_date: selectedDate,
      meal_type: mealType,
      food_name: foodName.trim(),
      serving_size: servingSize.trim(),
      calories: kcal,
      protein_g: Math.max(0, parseFloat(protein) || 0),
      carbs_g: Math.max(0, parseFloat(carbs) || 0),
      fat_g: Math.max(0, parseFloat(fat) || 0),
    };

    setSubmitting(true);
    try {
      if (editingId !== null) {
        await api.updateFood(editingId, payload);
        toast('Food entry updated.');
      } else {
        await api.addFood(payload);
        toast(`Added "${payload.food_name}" to ${mealType}.`);
      }
      setModalOpen(false);
      await loadDay(selectedDate);
      await refreshTodayFoods();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save food entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (entry: FoodLogEntry) => {
    try {
      await api.deleteFood(entry.id);
      await loadDay(selectedDate);
      await refreshTodayFoods();
      toast(`Removed "${entry.food_name}".`, 'info');
    } catch {
      toast('Failed to delete food entry.', 'error');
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

  return (
    <div className="space-y-6">
      {/* Header Row with Date Switcher & Add CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#102A56]">
            Food Journal
          </h2>
          <p className="mt-1 text-sm text-[#64748B]">
            {formatLongDate(selectedDate)} · Track breakfast, lunch, dinner, and snacks against your daily targets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-[10px] border border-[#E8EDF5] bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setSelectedDate(shiftISODate(selectedDate, -1))}
              className="rounded-[8px] p-1.5 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB] cursor-pointer"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-xs font-medium text-[#102A56] px-2 outline-none cursor-pointer"
            />
            <button
              type="button"
              onClick={() => setSelectedDate(shiftISODate(selectedDate, 1))}
              className="rounded-[8px] p-1.5 text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#2563EB] cursor-pointer"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          {selectedDate !== todayISO() && (
            <Button variant="secondary" size="sm" onClick={() => setSelectedDate(todayISO())}>
              Today
            </Button>
          )}
          <Button size="sm" onClick={() => openAddModal('breakfast')}>
            <Plus className="h-3.5 w-3.5" />
            Add Food
          </Button>
        </div>
      </div>

      {/* Daily Summary Card */}
      <Card className="p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 flex items-center justify-around sm:justify-start sm:gap-8">
            <ProgressRing
              value={totals.calories}
              max={targets.calories}
              size={136}
              stroke={11}
              color={remaining.calories < 0 ? '#F59E0B' : '#2563EB'}
              trackColor="#EFF6FF"
              centerTop={formatNumber(totals.calories)}
              centerTopClass="text-xl"
              centerBottom={`of ${formatNumber(targets.calories)}`}
            />
            <div className="space-y-3">
              <div>
                <p className="text-[11px] font-medium text-[#64748B]">Calories Remaining</p>
                <p
                  className={`text-2xl font-semibold tracking-[-0.02em] tabular-nums ${
                    remaining.calories < 0 ? 'text-[#B45309]' : 'text-[#102A56]'
                  }`}
                >
                  {remaining.calories < 0
                    ? `${formatNumber(Math.abs(remaining.calories))} over`
                    : `${formatNumber(remaining.calories)} kcal`}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#64748B]">Protein Remaining</p>
                <p
                  className={`text-sm font-semibold tabular-nums ${
                    remaining.protein_g <= 0 ? 'text-[#16A34A]' : 'text-[#2563EB]'
                  }`}
                >
                  {remaining.protein_g <= 0
                    ? 'Daily goal reached'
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
                color: 'bg-[#102A56]',
              },
              {
                label: 'Fat',
                consumed: totals.fat_g,
                target: targets.fat_g,
                left: remaining.fat_g,
                color: 'bg-[#93C5FD]',
              },
            ].map((m) => (
              <div key={m.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#172033]">{m.label}</span>
                  <span className="tabular-nums text-[#64748B]">
                    <strong className="font-semibold text-[#102A56]">{m.consumed.toFixed(1)}g</strong>{' '}
                    / {m.target}g
                    <span className="ml-2 text-[11px]">
                      ({m.left < 0 ? `${Math.abs(m.left).toFixed(1)}g over` : `${m.left.toFixed(1)}g left`})
                    </span>
                  </span>
                </div>
                <ProgressBar value={m.consumed} max={m.target} colorClass={m.color} heightClass="h-2" />
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* 4 Meal Cards Grid */}
      {loadingDay ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="p-5 space-y-3">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {MEAL_CONFIG.map((meal) => {
            const items = (daily?.entries ?? []).filter((e) => e.meal_type === meal.id);
            const mealKcal = totals.by_meal[meal.id] ?? 0;

            return (
              <Card key={meal.id} className="flex flex-col overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E8EDF5] bg-[#F8FAFC]">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#E8EDF5] bg-white">
                      {meal.icon}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[#102A56]">{meal.label}</h3>
                      <p className="text-[11px] text-[#64748B]">{meal.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge tone={mealKcal > 0 ? 'blue' : 'neutral'}>
                      {formatNumber(mealKcal)} kcal
                    </Badge>
                    <button
                      type="button"
                      onClick={() => openAddModal(meal.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] border border-[#E8EDF5] bg-white text-[#2563EB] hover:bg-[#EFF6FF] hover:border-[#BFDBFE] transition-colors cursor-pointer"
                      aria-label={`Add food to ${meal.label}`}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {items.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center px-5 py-9 text-center">
                    <p className="text-xs text-[#64748B]">No {meal.label.toLowerCase()} items logged.</p>
                    <button
                      type="button"
                      onClick={() => openAddModal(meal.id)}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add to {meal.label}
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-[#E8EDF5]">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-[#F8FAFC] transition-colors group"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#102A56] truncate">
                            {item.food_name}
                          </p>
                          <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                            {item.serving_size} ·{' '}
                            <span className="font-medium text-[#2563EB]">P {item.protein_g}g</span> ·{' '}
                            <span className="font-medium text-[#102A56]">C {item.carbs_g}g</span> ·{' '}
                            <span>F {item.fat_g}g</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-semibold text-[#102A56] tabular-nums">
                            {formatNumber(item.calories)} kcal
                          </span>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="rounded-[8px] p-1.5 text-[#94A3B8] hover:bg-[#EFF6FF] hover:text-[#2563EB] transition-colors cursor-pointer"
                            title="Edit entry"
                            aria-label={`Edit ${item.food_name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(item)}
                            className="rounded-[8px] p-1.5 text-[#94A3B8] hover:bg-[#FFFBEB] hover:text-[#B45309] transition-colors cursor-pointer"
                            title="Delete entry"
                            aria-label={`Delete ${item.food_name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Food Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId !== null ? 'Edit Food Entry' : 'Add Food Entry'}
        subtitle={formatLongDate(selectedDate)}
      >
        <div className="space-y-4">
          {editingId === null && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#64748B]">Quick lookup</span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowPresets((v) => !v)}
                >
                  <Search className="h-3.5 w-3.5" />
                  {showPresets ? 'Hide Presets' : 'Search Presets'}
                </Button>
              </div>

              {showPresets && (
                <div className="rounded-[12px] border border-[#E8EDF5] bg-[#F8FAFC] p-3 space-y-2.5">
                  <input
                    type="text"
                    placeholder="Search eggs, chicken, oats, salmon..."
                    value={presetQuery}
                    onChange={(e) => setPresetQuery(e.target.value)}
                    className="w-full rounded-[10px] border border-[#E8EDF5] bg-white px-3 py-2 text-xs text-[#102A56] placeholder-[#94A3B8] outline-none focus:border-[#2563EB]"
                  />
                  <div className="max-h-44 overflow-y-auto space-y-1">
                    {presets.map((p) => (
                      <button
                        key={p.food_name}
                        type="button"
                        onClick={() => applyPreset(p)}
                        className="flex w-full items-center justify-between rounded-[8px] px-2.5 py-2 text-left text-xs hover:bg-white hover:shadow-xs cursor-pointer transition-colors"
                      >
                        <div>
                          <p className="font-medium text-[#102A56]">{p.food_name}</p>
                          <p className="text-[11px] text-[#64748B]">
                            {p.serving_size} · P {p.protein_g} · C {p.carbs_g} · F {p.fat_g}
                          </p>
                        </div>
                        <span className="font-semibold text-[#2563EB] tabular-nums shrink-0 ml-2">
                          {p.calories} kcal
                        </span>
                      </button>
                    ))}
                    {presets.length === 0 && (
                      <p className="py-3 text-center text-xs text-[#64748B]">
                        No matching food presets.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Select
              id="modal-meal-type"
              label="Meal"
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
            >
              {MEAL_CONFIG.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </Select>

            <Input
              id="modal-food-name"
              label="Food Name"
              required
              placeholder="e.g. Grilled Chicken Breast"
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                id="modal-serving"
                label="Serving Size"
                required
                placeholder="e.g. 150g cooked"
                value={servingSize}
                onChange={(e) => setServingSize(e.target.value)}
              />
              <Input
                id="modal-kcal"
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

            <div className="grid grid-cols-3 gap-3">
              <Input
                id="modal-protein"
                label="Protein (g)"
                type="number"
                min={0}
                step="0.1"
                placeholder="0"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
              />
              <Input
                id="modal-carbs"
                label="Carbs (g)"
                type="number"
                min={0}
                step="0.1"
                placeholder="0"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
              />
              <Input
                id="modal-fat"
                label="Fat (g)"
                type="number"
                min={0}
                step="0.1"
                placeholder="0"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={autoCalcCalories}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Auto-calc calories from macros
              </button>
            </div>

            {formError && (
              <div className="rounded-[10px] border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs font-medium text-[#92400E]">
                {formError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E8EDF5]">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting
                  ? 'Saving...'
                  : editingId !== null
                    ? 'Save Changes'
                    : 'Add to Journal'}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
};
