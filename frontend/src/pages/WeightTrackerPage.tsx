import React, { useState } from 'react';
import {
  Activity,
  Calendar,
  LineChart as LineChartIcon,
  Plus,
  Scale,
  Target,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { formatLongDate, todayISO } from '../lib/format';
import {
  formatWeight,
  formatWeightDelta,
  formatWeightRate,
  kgToLb,
  lbToKg,
  weightUnitLabel,
} from '../lib/units';
import { WeightProgressChart } from '../components/charts/WeightProgressChart';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  MetricCard,
  ProgressBar,
  SectionHeader,
} from '../components/ui';

export const WeightTrackerPage: React.FC = () => {
  const { profile, settings, weights, refreshAll, refreshWeights, toast } = useApp();
  const unit = settings.unit_system;
  const uLabel = weightUnitLabel(unit);

  const [loggedDate, setLoggedDate] = useState(todayISO());
  const [weightInput, setWeightInput] = useState(
    profile
      ? String(unit === 'imperial' ? kgToLb(profile.weight_kg).toFixed(1) : profile.weight_kg.toFixed(1))
      : ''
  );
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!profile) return null;

  const entries = weights?.entries ?? [];
  const trends = weights?.trends;
  const targetKg = weights?.target_weight_kg ?? profile.target_weight_kg;

  const handleAddWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(weightInput);
    if (isNaN(parsed) || parsed <= 0) {
      toast('Please enter a valid weight value.', 'error');
      return;
    }
    const weightKg = unit === 'imperial' ? lbToKg(parsed) : parsed;
    if (weightKg < 30 || weightKg > 300) {
      toast('Weight must be between 30 kg and 300 kg.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await api.addWeight({ logged_date: loggedDate, weight_kg: weightKg, note });
      setNote('');
      await refreshAll();
      toast(`Logged ${parsed.toFixed(1)} ${uLabel} for ${formatLongDate(loggedDate)}.`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not log weight.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await api.deleteWeight(id);
      await refreshWeights();
      toast('Weight entry deleted.', 'info');
    } catch {
      toast('Failed to delete entry.', 'error');
    }
  };

  const handleLoadSamples = async () => {
    try {
      const res = await api.loadSampleHistory();
      if (res.loaded) {
        await refreshAll();
        toast(`Loaded ${res.weight_entries} sample weigh-ins to visualize trend tracking.`, 'info');
      }
    } catch {
      toast('Could not load sample entries.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Weight Tracker"
        subtitle="Record daily or weekly weigh-ins, inspect trend velocity, and track progress toward your target weight."
        action={
          entries.length < 2 && (
            <Button variant="secondary" size="sm" onClick={handleLoadSamples}>
              Load Sample Trend
            </Button>
          )
        }
      />

      {/* Trend KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Latest Weight"
          value={
            trends?.latest_kg !== null && trends?.latest_kg !== undefined
              ? formatWeight(trends.latest_kg, unit).split(' ')[0]
              : formatWeight(profile.weight_kg, unit).split(' ')[0]
          }
          unit={uLabel}
          sublabel={
            trends?.starting_kg !== null && trends?.starting_kg !== undefined
              ? `Start: ${formatWeight(trends.starting_kg, unit)}`
              : 'Log your first weigh-in'
          }
          icon={<Scale className="h-4 w-4" />}
          accent="blue"
        />
        <MetricCard
          label="Total Change"
          value={trends ? formatWeightDelta(trends.total_change_kg, unit).split(' ')[0] : '0.0'}
          unit={uLabel}
          sublabel={
            trends && trends.count >= 2
              ? `Across ${trends.count} weigh-ins`
              : 'Need 2+ entries for change'
          }
          icon={
            (trends?.total_change_kg ?? 0) <= 0 ? (
              <TrendingDown className="h-4 w-4" />
            ) : (
              <TrendingUp className="h-4 w-4" />
            )
          }
          accent={(trends?.total_change_kg ?? 0) === 0 ? 'neutral' : 'emerald'}
        />
        <MetricCard
          label="Avg Weekly Rate"
          value={
            trends?.avg_weekly_rate_kg !== null && trends?.avg_weekly_rate_kg !== undefined
              ? formatWeightRate(Math.abs(trends.avg_weekly_rate_kg), unit).split(' ')[0]
              : '—'
          }
          unit={
            trends?.avg_weekly_rate_kg !== null && trends?.avg_weekly_rate_kg !== undefined
              ? `${uLabel}/wk`
              : ''
          }
          sublabel={
            trends?.avg_weekly_rate_kg !== null && trends?.avg_weekly_rate_kg !== undefined
              ? trends.avg_weekly_rate_kg < 0
                ? 'Average weekly decrease'
                : trends.avg_weekly_rate_kg > 0
                  ? 'Average weekly increase'
                  : 'Stable weight trend'
              : 'Span 3+ days to calculate rate'
          }
          icon={<Activity className="h-4 w-4" />}
          accent="blue"
        />
        <MetricCard
          label="Target Remaining"
          value={
            trends?.distance_to_target_kg !== null && trends?.distance_to_target_kg !== undefined
              ? formatWeight(Math.abs(trends.distance_to_target_kg), unit).split(' ')[0]
              : formatWeight(Math.abs(profile.weight_kg - targetKg), unit).split(' ')[0]
          }
          unit={uLabel}
          sublabel={`Goal weight: ${formatWeight(targetKg, unit)}`}
          icon={<Target className="h-4 w-4" />}
          accent="emerald"
          progress={trends?.progress_pct ?? undefined}
        />
      </div>

      {/* Main Chart + Log Form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-[#102A56]">Weight Progress Graph</h2>
              <p className="text-xs text-[#64748B]">
                Blue area: logged weight · Dashed sky: 3-point moving average · Green line: target
                weight
              </p>
            </div>
            {trends?.progress_pct !== null && trends?.progress_pct !== undefined && (
              <Badge tone="emerald">{trends.progress_pct}% to goal</Badge>
            )}
          </div>

          {entries.length >= 2 ? (
            <WeightProgressChart entries={entries} targetWeightKg={targetKg} unit={unit} height={310} />
          ) : (
            <EmptyState
              icon={<LineChartIcon className="h-5 w-5" />}
              title="More weigh-ins needed for a trend line"
              description="Add at least 2 entries using the form on the right to see your progress graph and compare against your target weight."
              action={
                <Button variant="secondary" size="sm" onClick={handleLoadSamples}>
                  Load Sample 6-Week Trend
                </Button>
              }
            />
          )}

          {trends?.progress_pct !== null && trends?.progress_pct !== undefined && (
            <div className="mt-5 pt-4 border-t border-[#E8EDF5] space-y-1.5">
              <div className="flex justify-between text-xs text-[#64748B]">
                <span className="font-medium">Goal Completion Progress</span>
                <span className="font-bold text-[#16A34A] tabular-nums">{trends.progress_pct}%</span>
              </div>
              <ProgressBar value={trends.progress_pct} max={100} colorClass="bg-[#16A34A]" />
            </div>
          )}
        </Card>

        <Card className="p-6 lg:col-span-4">
          <h2 className="text-base font-bold text-[#102A56]">Log Weigh-In</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Logging a newer date automatically updates your profile weight and recalculates calories.
          </p>

          <form onSubmit={handleAddWeight} className="mt-5 space-y-4">
            <Input
              id="weight-date"
              label="Date"
              type="date"
              required
              value={loggedDate}
              onChange={(e) => setLoggedDate(e.target.value)}
            />
            <Input
              id="weight-val"
              label={`Weight (${uLabel})`}
              type="number"
              step="0.1"
              required
              placeholder={unit === 'metric' ? '79.5' : '175.0'}
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
            />
            <Input
              id="weight-note"
              label="Note (optional)"
              type="text"
              maxLength={120}
              placeholder="e.g. Fasted morning weigh-in"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button type="submit" className="w-full" disabled={submitting}>
              <Plus className="h-4 w-4" />
              {submitting ? 'Saving...' : 'Add Weight Entry'}
            </Button>
          </form>

          <div className="mt-5 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] p-3.5 text-[11px] text-[#1E3A8A] leading-relaxed">
            <strong className="text-[#102A56]">Pro tip:</strong> Weigh in under consistent
            conditions (morning, after restroom, before eating). Focus on multi-week trends rather
            than daily water-weight fluctuations.
          </div>
        </Card>
      </div>

      {/* Historical Table */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E8EDF5] bg-[#F8FAFC]">
          <div className="flex items-center gap-2 text-sm font-bold text-[#102A56]">
            <Calendar className="h-4 w-4 text-[#2563EB]" />
            Weight History ({entries.length})
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[#64748B]">
            No weight entries recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white text-[11px] uppercase tracking-wider text-[#64748B] border-b border-[#E8EDF5]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Date</th>
                  <th className="px-6 py-3 font-semibold">Weight</th>
                  <th className="px-6 py-3 font-semibold">Trend Avg</th>
                  <th className="px-6 py-3 font-semibold">Note</th>
                  <th className="px-6 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EDF5]">
                {[...entries].reverse().map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="px-6 py-3.5 font-medium text-[#172033] whitespace-nowrap">
                      {formatLongDate(entry.logged_date)}
                    </td>
                    <td className="px-6 py-3.5 font-bold text-[#102A56] tabular-nums whitespace-nowrap">
                      {formatWeight(entry.weight_kg, unit)}
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-[#2563EB] tabular-nums whitespace-nowrap">
                      {formatWeight(entry.moving_avg_kg, unit)}
                    </td>
                    <td className="px-6 py-3.5 text-[#64748B] text-xs max-w-xs truncate">
                      {entry.note || '—'}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        onClick={() => handleDelete(entry.id)}
                        className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#FFFBEB] hover:text-[#D97706] transition-colors cursor-pointer"
                        title="Delete entry"
                        aria-label={`Delete entry from ${entry.logged_date}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
