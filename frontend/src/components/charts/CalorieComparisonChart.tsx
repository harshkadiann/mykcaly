import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CalculationSummary } from '../../types';

export const CalorieComparisonChart: React.FC<{
  summary: CalculationSummary;
  height?: number;
}> = ({ summary, height = 240 }) => {
  const data = [
    { name: 'BMR', kcal: summary.bmr, isSelected: false, tone: 'bmr' },
    {
      name: 'Fat Loss',
      kcal: summary.goals.fat_loss.daily_calories,
      isSelected: summary.selected_goal === 'fat_loss',
      tone: 'goal',
    },
    {
      name: 'Maintenance',
      kcal: summary.goals.maintenance.daily_calories,
      isSelected: summary.selected_goal === 'maintenance',
      tone: 'goal',
    },
    {
      name: 'Muscle Gain',
      kcal: summary.goals.muscle_gain.daily_calories,
      isSelected: summary.selected_goal === 'muscle_gain',
      tone: 'goal',
    },
  ];

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 12, left: -10, bottom: 4 }}>
          <defs>
            <linearGradient id="activeBlueBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity={1} />
              <stop offset="100%" stopColor="#1D4ED8" stopOpacity={0.9} />
            </linearGradient>
            <linearGradient id="softBlueBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#93C5FD" stopOpacity={0.95} />
              <stop offset="100%" stopColor="#DBEAFE" stopOpacity={0.9} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis
            dataKey="name"
            stroke="#94A3B8"
            tick={{ fontSize: 11, fill: '#64748B', fontWeight: 500 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            stroke="#94A3B8"
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            width={52}
          />
          <Tooltip
            cursor={{ fill: '#EFF6FF' }}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '12px',
              boxShadow: '0 8px 24px -6px rgba(11, 31, 68, 0.12)',
              fontSize: '12px',
              color: '#172B4D',
            }}
            labelStyle={{ color: '#0B1F44', fontWeight: 600 }}
            formatter={(val: number) => [`${Math.round(val).toLocaleString()} kcal/day`, 'Energy']}
          />
          <Bar dataKey="kcal" radius={[8, 8, 2, 2]} maxBarSize={58}>
            {data.map((item) => (
              <Cell
                key={item.name}
                fill={
                  item.isSelected
                    ? 'url(#activeBlueBar)'
                    : item.tone === 'bmr'
                      ? '#CBD5E1'
                      : 'url(#softBlueBar)'
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
