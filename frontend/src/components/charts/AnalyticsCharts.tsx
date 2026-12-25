import React from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface DailySeriesPoint {
  date: string;
  label: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  foodLogged: boolean;
  weightLogged: boolean;
  exerciseBaseline: number;
  workoutMinutes: number | null;
  steps: number | null;
  waterMl: number;
  sleepHours: number | null;
}

const tooltipStyle = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E8EDF5',
  borderRadius: '12px',
  boxShadow: '0 8px 24px -8px rgba(16, 42, 86, 0.14)',
  fontSize: '12px',
  color: '#172033',
};

export const CalorieIntakeTrendChart: React.FC<{
  data: DailySeriesPoint[];
  targetCalories: number;
  height?: number;
  variant?: 'bar' | 'area';
}> = ({ data, targetCalories, height = 260, variant = 'bar' }) => (
  <div style={{ width: '100%', height }}>
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 14, right: 12, left: -12, bottom: 2 }}>
        <defs>
          <linearGradient id="calorieAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#2563EB" stopOpacity={0.18} />
            <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF5" vertical={false} />
        <XAxis
          dataKey="label"
          stroke="#94A3B8"
          tick={{ fontSize: 11, fill: '#64748B' }}
          axisLine={false}
          tickLine={false}
          minTickGap={14}
        />
        <YAxis
          stroke="#94A3B8"
          tick={{ fontSize: 11, fill: '#64748B' }}
          axisLine={false}
          tickLine={false}
          width={52}
        />
        <Tooltip
          cursor={{ fill: '#F8FAFC' }}
          contentStyle={tooltipStyle}
          labelStyle={{ color: '#102A56', fontWeight: 600, marginBottom: '2px' }}
          formatter={(val: number) => [`${Math.round(val).toLocaleString()} kcal`, 'Intake']}
        />
        <ReferenceLine
          y={targetCalories}
          stroke="#102A56"
          strokeDasharray="4 4"
          strokeOpacity={0.45}
          label={{
            value: `Target ${targetCalories.toLocaleString()}`,
            position: 'insideTopRight',
            fill: '#64748B',
            fontSize: 10,
            fontWeight: 500,
          }}
        />
        {variant === 'area' ? (
          <Area
            type="monotone"
            dataKey="calories"
            stroke="#2563EB"
            strokeWidth={2.25}
            fill="url(#calorieAreaGrad)"
            activeDot={{ r: 5, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 }}
          />
        ) : (
          <Bar dataKey="calories" fill="#2563EB" radius={[6, 6, 2, 2]} maxBarSize={36} />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  </div>
);

export const ProteinTrendChart: React.FC<{
  data: DailySeriesPoint[];
  targetProteinG: number;
  height?: number;
}> = ({ data, targetProteinG, height = 240 }) => (
  <div style={{ width: '100%', height }}>
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 14, right: 12, left: -16, bottom: 2 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF5" vertical={false} />
        <XAxis
          dataKey="label"
          stroke="#94A3B8"
          tick={{ fontSize: 11, fill: '#64748B' }}
          axisLine={false}
          tickLine={false}
          minTickGap={14}
        />
        <YAxis
          stroke="#94A3B8"
          tick={{ fontSize: 11, fill: '#64748B' }}
          axisLine={false}
          tickLine={false}
          unit="g"
          width={48}
        />
        <Tooltip
          cursor={{ fill: '#F8FAFC' }}
          contentStyle={tooltipStyle}
          labelStyle={{ color: '#102A56', fontWeight: 600, marginBottom: '2px' }}
          formatter={(val: number) => [`${val.toFixed(1)} g`, 'Protein']}
        />
        <ReferenceLine
          y={targetProteinG}
          stroke="#16A34A"
          strokeDasharray="4 4"
          strokeWidth={1.5}
          label={{
            value: `Goal ${targetProteinG}g`,
            position: 'insideTopRight',
            fill: '#16A34A',
            fontSize: 10,
            fontWeight: 500,
          }}
        />
        <Bar dataKey="protein_g" fill="#102A56" radius={[6, 6, 2, 2]} maxBarSize={32} />
      </BarChart>
    </ResponsiveContainer>
  </div>
);

export const ExerciseExpenditureChart: React.FC<{
  data: DailySeriesPoint[];
  avgDailyExercise: number;
  height?: number;
}> = ({ data, avgDailyExercise, height = 240 }) => {
  const hasWorkoutMinutes = data.some((d) => d.workoutMinutes !== null && d.workoutMinutes > 0);

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 14, right: 12, left: -14, bottom: 2 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF5" vertical={false} />
          <XAxis
            dataKey="label"
            stroke="#94A3B8"
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            minTickGap={14}
          />
          <YAxis
            stroke="#94A3B8"
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            unit={hasWorkoutMinutes ? 'm' : ''}
            width={50}
          />
          <Tooltip
            cursor={{ fill: '#F8FAFC' }}
            contentStyle={tooltipStyle}
            labelStyle={{ color: '#102A56', fontWeight: 600, marginBottom: '2px' }}
            formatter={(val: number) =>
              hasWorkoutMinutes
                ? [`${val} min`, 'Workout Duration']
                : [`${Math.round(val).toLocaleString()} kcal/day`, 'Planned Exercise Avg']
            }
          />
          {!hasWorkoutMinutes && (
            <ReferenceLine
              y={avgDailyExercise}
              stroke="#2563EB"
              strokeDasharray="4 4"
              strokeOpacity={0.5}
            />
          )}
          <Bar
            dataKey={hasWorkoutMinutes ? 'workoutMinutes' : 'exerciseBaseline'}
            fill={hasWorkoutMinutes ? '#2563EB' : '#93C5FD'}
            radius={[6, 6, 2, 2]}
            maxBarSize={32}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const ConsistencyGrid: React.FC<{
  data: DailySeriesPoint[];
}> = ({ data }) => {
  const getLevel = (d: DailySeriesPoint) => {
    const score =
      (d.foodLogged ? 1 : 0) +
      (d.weightLogged ? 1 : 0) +
      ((d.workoutMinutes ?? 0) > 0 || (d.steps ?? 0) > 0 || d.waterMl > 0 ? 1 : 0);
    return score;
  };

  const levelClass = [
    'bg-[#F1F5F9] border-[#E8EDF5]',
    'bg-[#DBEAFE] border-[#BFDBFE]',
    'bg-[#60A5FA] border-[#3B82F6]',
    'bg-[#2563EB] border-[#1D4ED8]',
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {data.map((d) => {
          const level = getLevel(d);
          const details: string[] = [];
          if (d.foodLogged) details.push(`${d.calories} kcal`);
          if (d.weightLogged) details.push('Weight logged');
          if ((d.workoutMinutes ?? 0) > 0) details.push(`${d.workoutMinutes}m workout`);
          if ((d.steps ?? 0) > 0) details.push(`${d.steps?.toLocaleString()} steps`);
          if (d.waterMl > 0) details.push(`${d.waterMl} ml water`);
          const tip =
            details.length > 0 ? `${d.label}: ${details.join(' · ')}` : `${d.label}: No logs`;
          return (
            <div
              key={d.date}
              title={tip}
              className={`h-6 w-6 rounded-[6px] border transition-transform hover:scale-110 ${levelClass[level]}`}
            />
          );
        })}
      </div>
      <div className="flex items-center justify-between text-[11px] text-[#64748B]">
        <span>Hover any square for day breakdown</span>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          {levelClass.map((cls, i) => (
            <span key={i} className={`inline-block h-3 w-3 rounded-[4px] border ${cls}`} />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
};
