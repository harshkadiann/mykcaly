import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import type { SafetyWarning } from '../../types';

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}> = ({ children, className = '', onClick }) => (
  <div
    onClick={onClick}
    className={`rounded-2xl border border-[#E2E8F0] bg-white shadow-card transition-all duration-200 ${
      onClick ? 'cursor-pointer hover:border-[#93C5FD] hover:shadow-card-hover' : ''
    } ${className}`}
  >
    {children}
  </div>
);

export const MetricCard: React.FC<{
  label: string;
  value: string;
  unit?: string;
  sublabel?: string;
  icon: React.ReactNode;
  accent?: 'blue' | 'emerald' | 'amber' | 'rose' | 'neutral';
  progress?: number;
}> = ({ label, value, unit, sublabel, icon, accent = 'blue', progress }) => {
  const accentMap = {
    blue: 'text-[#2563EB] bg-[#EFF6FF] border-[#DBEAFE]',
    emerald: 'text-[#16A34A] bg-[#F0FDF4] border-[#DCFCE7]',
    amber: 'text-[#D97706] bg-[#FFFBEB] border-[#FEF3C7]',
    rose: 'text-[#2563EB] bg-[#EFF6FF] border-[#DBEAFE]',
    neutral: 'text-[#172B4D] bg-[#F5F9FF] border-[#E2E8F0]',
  };
  const barMap = {
    blue: 'bg-[#2563EB]',
    emerald: 'bg-[#16A34A]',
    amber: 'bg-[#F59E0B]',
    rose: 'bg-[#2563EB]',
    neutral: 'bg-[#64748B]',
  };

  return (
    <Card className="p-5 hover:border-[#BFDBFE] hover:shadow-card-hover transition-all duration-200 group">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
          {label}
        </span>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${accentMap[accent]} transition-transform duration-200 group-hover:scale-105`}
        >
          {icon}
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="text-2xl font-bold tracking-tight text-[#0B1F44] tabular-nums">
          {value}
        </span>
        {unit && <span className="text-xs font-medium text-[#64748B]">{unit}</span>}
      </div>
      {sublabel && <p className="mt-1.5 text-xs text-[#64748B] leading-snug">{sublabel}</p>}
      {typeof progress === 'number' && (
        <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EFF6FF]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barMap[accent]}`}
            style={{ width: `${Math.max(3, Math.min(100, progress))}%` }}
          />
        </div>
      )}
    </Card>
  );
};

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
  }
> = ({ variant = 'primary', size = 'md', className = '', children, ...props }) => {
  const variants = {
    primary:
      'bg-[#2563EB] text-white border border-[#2563EB] hover:bg-[#1D4ED8] hover:border-[#1D4ED8] shadow-blue-btn disabled:bg-[#93C5FD] disabled:border-[#93C5FD] disabled:shadow-none',
    secondary:
      'bg-white text-[#2563EB] border border-[#BFDBFE] hover:bg-[#EFF6FF] hover:border-[#2563EB] disabled:opacity-45',
    ghost:
      'bg-transparent text-[#64748B] border border-transparent hover:bg-[#EFF6FF] hover:text-[#2563EB] disabled:opacity-45',
    danger:
      'bg-white text-[#B45309] border border-[#FCD34D] hover:bg-[#FFFBEB] hover:border-[#F59E0B] disabled:opacity-45',
  };
  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs rounded-xl gap-1.5',
    md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
    lg: 'px-6 py-3 text-sm rounded-xl gap-2',
  };

  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 cursor-pointer disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'blue' | 'emerald' | 'amber' | 'rose' | 'neutral';
  className?: string;
}> = ({ children, tone = 'neutral', className = '' }) => {
  const tones = {
    blue: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
    emerald: 'bg-[#F0FDF4] text-[#16A34A] border-[#DCFCE7]',
    amber: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    rose: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    neutral: 'bg-[#F5F9FF] text-[#475569] border-[#E2E8F0]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

export const Input: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string; error?: string }
> = ({ label, hint, error, className = '', id, ...props }) => (
  <div className="space-y-1.5">
    {label && (
      <label htmlFor={id} className="block text-xs font-semibold text-[#172B4D]">
        {label}
      </label>
    )}
    <input
      id={id}
      {...props}
      className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#0B1F44] placeholder-[#94A3B8] outline-none transition-all focus:border-[#2563EB] focus:ring-3 focus:ring-[#DBEAFE] ${
        error ? 'border-[#F59E0B]' : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
      } ${className}`}
    />
    {error ? (
      <p className="text-xs text-[#B45309]">{error}</p>
    ) : hint ? (
      <p className="text-[11px] text-[#64748B]">{hint}</p>
    ) : null}
  </div>
);

export const Select: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string; hint?: string }
> = ({ label, hint, className = '', id, children, ...props }) => (
  <div className="space-y-1.5">
    {label && (
      <label htmlFor={id} className="block text-xs font-semibold text-[#172B4D]">
        {label}
      </label>
    )}
    <select
      id={id}
      {...props}
      className={`w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0B1F44] outline-none transition-all hover:border-[#CBD5E1] focus:border-[#2563EB] focus:ring-3 focus:ring-[#DBEAFE] ${className}`}
    >
      {children}
    </select>
    {hint && <p className="text-[11px] text-[#64748B]">{hint}</p>}
  </div>
);

export const ProgressBar: React.FC<{
  value: number;
  max: number;
  colorClass?: string;
  heightClass?: string;
}> = ({ value, max, colorClass = 'bg-[#2563EB]', heightClass = 'h-2' }) => {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={`w-full overflow-hidden rounded-full bg-[#EFF6FF] ${heightClass}`}>
      <div
        className={`h-full rounded-full transition-all duration-500 ${colorClass}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};

export const ProgressRing: React.FC<{
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  color?: string;
  centerTop: string;
  centerBottom: string;
}> = ({ value, max, size = 128, stroke = 10, color = '#2563EB', centerTop, centerBottom }) => {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const offset = circumference * (1 - ratio);

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#DBEAFE"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className="text-lg font-bold text-[#0B1F44] tabular-nums leading-tight">
          {centerTop}
        </span>
        <span className="text-[11px] font-medium text-[#64748B] mt-0.5">{centerBottom}</span>
      </div>
    </div>
  );
};

export const SafetyAlertList: React.FC<{ warnings: SafetyWarning[]; compact?: boolean }> = ({
  warnings,
  compact = false,
}) => {
  if (!warnings.length) return null;
  const styles = {
    critical: {
      wrap: 'border-[#FCD34D] bg-[#FFFBEB] text-[#78350F]',
      icon: <ShieldAlert className="h-4 w-4 text-[#D97706] shrink-0 mt-0.5" />,
      title: 'text-[#92400E]',
    },
    warning: {
      wrap: 'border-[#FDE68A] bg-[#FFFBEB] text-[#78350F]',
      icon: <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />,
      title: 'text-[#92400E]',
    },
    info: {
      wrap: 'border-[#DBEAFE] bg-[#EFF6FF] text-[#1E3A8A]',
      icon: <Info className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />,
      title: 'text-[#0B1F44]',
    },
  };

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      {warnings.map((w) => {
        const s = styles[w.severity];
        return (
          <div
            key={w.code}
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-xs leading-relaxed ${s.wrap}`}
          >
            {s.icon}
            <div>
              <p className={`font-semibold ${s.title}`}>{w.title}</p>
              <p className="mt-0.5 opacity-90">{w.message}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, action }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-[#0B1F44]">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-[#64748B]">{subtitle}</p>}
    </div>
    {action && <div className="flex flex-wrap items-center gap-2 shrink-0">{action}</div>}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#BFDBFE] bg-[#F5F9FF] px-6 py-12 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#2563EB] border border-[#DBEAFE]">
      {icon}
    </div>
    <h3 className="mt-4 text-base font-semibold text-[#0B1F44]">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm text-[#64748B]">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ToastContainer: React.FC<{
  toasts: { id: number; message: string; tone: 'success' | 'error' | 'info' }[];
  dismiss: (id: number) => void;
}> = ({ toasts, dismiss }) => {
  if (!toasts.length) return null;
  const styles = {
    success: 'border-[#BBF7D0] bg-white text-[#172B4D]',
    error: 'border-[#FCD34D] bg-white text-[#172B4D]',
    info: 'border-[#DBEAFE] bg-white text-[#172B4D]',
  };
  const icons = {
    success: <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0" />,
    error: <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0" />,
    info: <Info className="h-4 w-4 text-[#2563EB] shrink-0" />,
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-card-hover animate-fade-in ${styles[t.tone]}`}
        >
          {icons[t.tone]}
          <span className="flex-1 font-medium text-[#172B4D]">{t.message}</span>
          <button
            onClick={() => dismiss(t.id)}
            className="text-[#94A3B8] hover:text-[#172B4D] cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
