import React, { useState } from 'react';
import {
  Database,
  Download,
  RefreshCw,
  Ruler,
  ShieldCheck,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { BRAND_NAME, BRAND_VERSION } from '../lib/brand';
import { goalLabel } from '../lib/format';
import { formatHeight, formatWeight } from '../lib/units';
import type { UnitSystem } from '../types';
import { Badge, Button, Card, SectionHeader } from '../components/ui';

export const SettingsPage: React.FC = () => {
  const {
    profile,
    settings,
    summary,
    navigate,
    updateSettings,
    refreshAll,
    toast,
  } = useApp();

  const [confirmReset, setConfirmReset] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleUnitChange = async (unit: UnitSystem) => {
    try {
      await updateSettings({ unit_system: unit });
      toast(
        `Display units switched to ${unit === 'metric' ? 'Metric (kg, cm)' : 'Imperial (lb, ft/in)'}.`
      );
    } catch {
      toast('Failed to update unit preference.', 'error');
    }
  };

  const handleExport = async () => {
    try {
      const payload = await api.exportData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `silycaly-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast(`Exported your complete ${BRAND_NAME} data backup.`);
    } catch {
      toast('Export failed.', 'error');
    }
  };

  const handleSampleHistory = async () => {
    setBusy(true);
    try {
      const res = await api.loadSampleHistory();
      if (res.loaded) {
        await refreshAll();
        toast(
          `Loaded ${res.weight_entries} weight entries and ${res.food_entries_added} sample meals.`,
          'info'
        );
      } else {
        toast(res.message || 'Could not load sample data.', 'error');
      }
    } catch {
      toast('Failed to load sample data.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    try {
      await api.resetAllData();
      setConfirmReset(false);
      await refreshAll();
      toast('All local data cleared.', 'info');
      navigate('welcome');
    } catch {
      toast('Failed to reset data.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Settings & Data"
        subtitle="Manage measurement units, profile preferences, backups, and scientific methodology info."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile Summary */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#102A56]">
              <UserCircle2 className="h-4 w-4 text-[#2563EB]" />
              Active Profile
            </div>
            <Button variant="secondary" size="sm" onClick={() => navigate('onboarding')}>
              Edit Profile
            </Button>
          </div>
          {profile && summary ? (
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#F8FAFC] border border-[#DBEAFE] p-3">
                <p className="text-[#64748B]">Name / Sex / Age</p>
                <p className="mt-1 font-bold text-[#102A56] capitalize">
                  {profile.name} · {profile.sex} · {profile.age}y
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#DBEAFE] p-3">
                <p className="text-[#64748B]">Height</p>
                <p className="mt-1 font-bold text-[#102A56]">
                  {formatHeight(profile.height_cm, settings.unit_system)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#DBEAFE] p-3">
                <p className="text-[#64748B]">Current → Target</p>
                <p className="mt-1 font-bold text-[#102A56] tabular-nums">
                  {formatWeight(profile.weight_kg, settings.unit_system)} →{' '}
                  {formatWeight(profile.target_weight_kg, settings.unit_system)}
                </p>
              </div>
              <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3">
                <p className="text-[#64748B]">Active Goal</p>
                <p className="mt-1 font-bold text-[#2563EB]">{goalLabel(profile.selected_goal)}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#64748B]">No active profile configured yet.</p>
          )}
        </Card>

        {/* Unit System */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#102A56]">
            <Ruler className="h-4 w-4 text-[#2563EB]" />
            Display Units
          </div>
          <p className="text-xs text-[#64748B] leading-relaxed">
            Canonical measurements are always stored in metric internally so unit conversions never
            accumulate rounding drift.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-1">
            {(
              [
                { id: 'metric', title: 'Metric', desc: 'Kilograms (kg), Centimeters (cm)' },
                { id: 'imperial', title: 'Imperial', desc: 'Pounds (lb), Feet & Inches (ft/in)' },
              ] as { id: UnitSystem; title: string; desc: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => handleUnitChange(opt.id)}
                className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                  settings.unit_system === opt.id
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#102A56]'
                    : 'border-[#E8EDF5] bg-white text-[#64748B] hover:border-[#BFDBFE] hover:bg-[#F8FAFC]'
                }`}
              >
                <p className="text-sm font-bold">{opt.title}</p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">{opt.desc}</p>
              </button>
            ))}
          </div>
        </Card>

        {/* Data Management */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#102A56]">
            <Database className="h-4 w-4 text-[#2563EB]" />
            Database & Backup Management
          </div>
          <p className="text-xs text-[#64748B] leading-relaxed">
            Your profile, weight history, and food logs are stored persistently via the {BRAND_NAME} API
            (PostgreSQL in production via{' '}
            <code className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[#2563EB]">DATABASE_URL</code>{' '}
            or local SQLite in development).
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Button variant="secondary" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" />
              Export JSON Backup
            </Button>
            <Button variant="secondary" size="sm" onClick={handleSampleHistory} disabled={busy}>
              <RefreshCw className="h-3.5 w-3.5" />
              Load Sample Tracking Data
            </Button>
          </div>

          <div className="pt-4 border-t border-[#E8EDF5]">
            {!confirmReset ? (
              <Button variant="danger" size="sm" onClick={() => setConfirmReset(true)}>
                <Trash2 className="h-3.5 w-3.5" />
                Reset All Local Data
              </Button>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-3">
                <span className="text-xs font-medium text-[#92400E] mr-auto">
                  Delete profile, weight logs, and food history?
                </span>
                <Button variant="danger" size="sm" disabled={busy} onClick={handleReset}>
                  Confirm Reset
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
                  Cancel
                </Button>
              </div>
            )}
          </div>
        </Card>

        {/* Scientific Integrity */}
        <Card className="p-6 space-y-3 bg-[#F8FAFC] border-[#DBEAFE]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#102A56]">
              <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
              About {BRAND_NAME} · Scientific Methodology & Safety
            </div>
            <Badge tone="blue">{BRAND_VERSION}</Badge>
          </div>
          <ul className="space-y-2 text-xs text-[#64748B] leading-relaxed list-disc pl-4">
            <li>
              <strong className="text-[#102A56]">BMR:</strong> Mifflin-St Jeor (1990) resting energy
              equation — validated for modern adult populations.
            </li>
            <li>
              <strong className="text-[#102A56]">Non-Exercise TDEE:</strong> Activity multipliers
              represent baseline daily movement (NEAT/TEF) only; planned weekly workouts are added as{' '}
              <code className="rounded bg-white px-1 py-0.5 text-[#2563EB]">
                Weekly Calories ÷ 7
              </code>{' '}
              to prevent double-counting.
            </li>
            <li>
              <strong className="text-[#102A56]">Safety Floors:</strong> Targets below BMR or
              general minimum guidelines (1,200 kcal female / 1,500 kcal male) trigger explicit
              warnings.
            </li>
            <li>
              <strong className="text-[#102A56]">Wearable Accuracy:</strong> Fitness trackers can
              overestimate exercise burn by 15–30%. Adjust intake based on real multi-week weight
              trends.
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
};
