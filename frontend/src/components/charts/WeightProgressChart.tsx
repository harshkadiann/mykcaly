import React from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatShortDate } from '../../lib/format';
import { weightUnitLabel, weightValue } from '../../lib/units';
import type { UnitSystem, WeightLogEntry } from '../../types';

export const WeightProgressChart: React.FC<{
  entries: WeightLogEntry[];
  targetWeightKg: number | null;
  unit: UnitSystem;
  height?: number;
}> = ({ entries, targetWeightKg, unit, height = 280 }) => {
  const unitLabel = weightUnitLabel(unit);

  const data = entries.map((e) => ({
    date: formatShortDate(e.logged_date),
    fullDate: e.logged_date,
    weight: weightValue(e.weight_kg, unit, 1),
    trend: weightValue(e.moving_avg_kg, unit, 1),
    note: e.note,
  }));

  const targetVal = targetWeightKg !== null ? weightValue(targetWeightKg, unit, 1) : null;
  const values = data.map((d) => d.weight);
  if (targetVal !== null) values.push(targetVal);

  const minVal = values.length ? Math.floor(Math.min(...values) - 1.5) : 0;
  const maxVal = values.length ? Math.ceil(Math.max(...values) + 1.5) : 100;

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 14, right: 16, left: -12, bottom: 2 }}>
          <defs>
            <linearGradient id="weightBlueGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2563EB" stopOpacity={0.16} />
              <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E8EDF5" vertical={false} />
          <XAxis
            dataKey="date"
            stroke="#94A3B8"
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            minTickGap={16}
          />
          <YAxis
            domain={[minVal, maxVal]}
            stroke="#94A3B8"
            tick={{ fontSize: 11, fill: '#64748B' }}
            axisLine={false}
            tickLine={false}
            unit={` ${unitLabel}`}
            width={62}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #E8EDF5',
              borderRadius: '12px',
              boxShadow: '0 8px 24px -8px rgba(16, 42, 86, 0.14)',
              fontSize: '12px',
              color: '#172033',
            }}
            labelStyle={{ color: '#102A56', fontWeight: 600, marginBottom: '2px' }}
            formatter={(val: number, name: string) => [
              `${val} ${unitLabel}`,
              name === 'weight' ? 'Logged Weight' : '3-Point Trend',
            ]}
            labelFormatter={(label, payload) => {
              const p = payload?.[0]?.payload;
              return p?.note ? `${label} · ${p.note}` : `${label}`;
            }}
          />
          {targetVal !== null && (
            <ReferenceLine
              y={targetVal}
              stroke="#16A34A"
              strokeDasharray="4 4"
              strokeWidth={1.5}
              label={{
                value: `Target ${targetVal} ${unitLabel}`,
                position: 'insideTopRight',
                fill: '#16A34A',
                fontSize: 11,
                fontWeight: 500,
              }}
            />
          )}
          <Area
            type="monotone"
            dataKey="weight"
            stroke="#2563EB"
            strokeWidth={2.25}
            fill="url(#weightBlueGradient)"
            dot={{ r: 3.5, fill: '#FFFFFF', stroke: '#2563EB', strokeWidth: 2 }}
            activeDot={{ r: 5.5, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 }}
          />
          <Line
            type="monotone"
            dataKey="trend"
            stroke="#93C5FD"
            strokeWidth={1.75}
            strokeDasharray="4 4"
            dot={false}
            activeDot={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};
