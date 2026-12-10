import React from 'react';
import {
  ResponsiveContainer, BarChart, Bar, AreaChart, Area,
  PieChart, Pie, Cell, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import { formatINR } from '../../utils/format.js';
import { useTheme } from '../../context/ThemeContext.jsx';

const PALETTE = ['#065F46', '#18181B', '#E11D48', '#B45309', '#52525B'];
const DARK_PALETTE = ['#10B981', '#F3F1EC', '#FB7185', '#FBBF24', '#94A3B8'];

export function RevenueBarChart({ data = [] }) {
  const { isDark } = useTheme();
  if (!data.length) {
    return <p className="text-sm text-[#71717A] py-8 text-center">No analytics data available yet.</p>;
  }

  const chartData = data.map((d) => ({
    name: (d.title || d.category || '').slice(0, 18),
    revenue: d.revenue || 0
  }));

  const gridColor = isDark ? '#272D2A' : '#E4E4E7';
  const tickColor = isDark ? '#A3A098' : '#71717A';
  const tipBg = isDark ? '#151917' : '#FFFFFF';
  const tipBorder = isDark ? '#272D2A' : '#E4E4E7';
  const tipText = isDark ? '#F3F1EC' : '#18181B';
  const barColor = isDark ? '#10B981' : '#065F46';

  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 11 }} />
          <YAxis tick={{ fill: tickColor, fontSize: 11, fontFamily: 'JetBrains Mono' }} />
          <Tooltip
            formatter={(value) => formatINR(value)}
            contentStyle={{ backgroundColor: tipBg, borderColor: tipBorder, borderRadius: 12, color: tipText, fontSize: 12 }}
          />
          <Bar dataKey="revenue" fill={barColor} radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function VelocityAreaChart({ series = [], height = 210 }) {
  const { isDark } = useTheme();
  const chartData = series.length
    ? series
    : [
        { label: 'Mon', value: 18500 },
        { label: 'Tue', value: 24200 },
        { label: 'Wed', value: 21900 },
        { label: 'Thu', value: 36400 },
        { label: 'Fri', value: 48200 },
        { label: 'Sat', value: 62800 },
        { label: 'Sun', value: 74500 }
      ];

  const gridColor = isDark ? '#272D2A' : '#E4E4E7';
  const tickColor = isDark ? '#A3A098' : '#71717A';
  const tipBg = isDark ? '#151917' : '#FFFFFF';
  const tipBorder = isDark ? '#272D2A' : '#E4E4E7';
  const tipText = isDark ? '#F3F1EC' : '#18181B';
  const lineColor = isDark ? '#10B981' : '#065F46';

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11, fontFamily: 'JetBrains Mono' }} />
          <YAxis tick={{ fill: tickColor, fontSize: 11, fontFamily: 'JetBrains Mono' }} />
          <Tooltip
            formatter={(val) => formatINR(val)}
            contentStyle={{ backgroundColor: tipBg, borderColor: tipBorder, borderRadius: 12, color: tipText, fontSize: 12 }}
          />
          <Area type="monotone" dataKey="value" stroke={lineColor} strokeWidth={2.5} fill={lineColor} fillOpacity={0.14} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MethodDonutChart({ segments = [], centerLabel = 'Settled', centerValue = '₹0' }) {
  const { isDark } = useTheme();
  const colors = isDark ? DARK_PALETTE : PALETTE;
  const total = segments.reduce((s, x) => s + (x.value || 0), 0) || 1;
  const chartData = segments.length ? segments : [{ label: 'UPI', value: 1 }];

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative w-36 h-36 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={chartData} dataKey="value" nameKey="label" innerRadius={44} outerRadius={64} paddingAngle={2}>
              {chartData.map((_, i) => (
                <Cell key={i} fill={colors[i % colors.length]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[10px] uppercase tracking-wider text-[#71717A]">{centerLabel}</span>
          <span className="text-xs font-bold text-[#18181B] font-mono tabular-nums">{centerValue}</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {segments.map((seg, i) => {
          const pct = Math.round(((seg.value || 0) / total) * 100);
          return (
            <div key={seg.label} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-[#18181B] uppercase font-medium">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colors[i % colors.length] }} />
                {seg.label}
              </span>
              <span className="font-mono tabular-nums text-[#18181B]">
                {formatINR(seg.value || 0)} <span className="text-[#71717A]">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CapacityRing({ percent = 0, label = 'Fill Rate', size = 112 }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={radius} stroke="#E4E4E7" strokeWidth={strokeWidth} fill="transparent" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#065F46"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            fill="transparent"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold text-[#18181B] font-mono tabular-nums">{clamped}%</span>
        </div>
      </div>
      <span className="text-xs text-[#71717A] mt-2 font-medium">{label}</span>
    </div>
  );
}
