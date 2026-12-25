import React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { MacroTargets } from '../../types';

export const MacroDonutChart: React.FC<{ macros: MacroTargets; height?: number }> = ({
  macros,
  height = 220,
}) => {
  const data = [
    { name: 'Protein', value: macros.protein_calories, grams: macros.protein_g, color: '#2563EB' },
    { name: 'Carbs', value: macros.carbs_calories, grams: macros.carbs_g, color: '#102A56' },
    { name: 'Fat', value: macros.fat_calories, grams: macros.fat_g, color: '#93C5FD' },
  ];

  return (
    <div className="relative" style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="68%"
            outerRadius="88%"
            paddingAngle={3}
            stroke="#FFFFFF"
            strokeWidth={2}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E8EDF5',
              borderRadius: '12px',
              boxShadow: '0 8px 24px -8px rgba(16, 42, 86, 0.14)',
              fontSize: '12px',
              color: '#172033',
            }}
            formatter={(value: number, _name, item) => [
              `${item.payload.grams}g (${Math.round(value)} kcal)`,
              item.payload.name,
            ]}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[22px] font-semibold tracking-[-0.02em] text-[#102A56] tabular-nums">
          {macros.target_calories.toLocaleString()}
        </span>
        <span className="text-[11px] font-medium text-[#64748B]">kcal / day</span>
      </div>
    </div>
  );
};
