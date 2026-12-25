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
        <BarChart data={data} margin={{ top: 10, right: 10, left: -12, bottom: 2 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF5" vertical={false} />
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
            cursor={{ fill: '#F8FAFC' }}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E8EDF5',
              borderRadius: '12px',
              boxShadow: '0 8px 24px -8px rgba(16, 42, 86, 0.14)',
              fontSize: '12px',
              color: '#172033',
            }}
            labelStyle={{ color: '#102A56', fontWeight: 600, marginBottom: '2px' }}
            formatter={(val: number) => [`${Math.round(val).toLocaleString()} kcal/day`, 'Target']}
          />
          <Bar dataKey="kcal" radius={[8, 8, 2, 2]} maxBarSize={52}>
            {data.map((item) => (
              <Cell
                key={item.name}
                fill={
                  item.isSelected
                    ? '#2563EB'
                    : item.tone === 'bmr'
                      ? '#CBD5E1'
                      : '#BFDBFE'
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
