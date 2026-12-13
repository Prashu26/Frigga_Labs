import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { formatMs, formatPercent } from '../../lib/format.js';
import EmptyState from '../ui/EmptyState.jsx';
import Skeleton from '../ui/Skeleton.jsx';

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) {
    return null;
  }

  const point = payload[0].payload;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">{point.label}</p>
      <p className="mt-1 text-slate-600">Latency: {formatMs(point.responseTimeMs)}</p>
      <p className="text-slate-600">Uptime: {formatPercent(point.uptimePct)}</p>
      <p className="text-slate-500">{point.totalChecks} checks</p>
    </div>
  );
}

export default function LatencyChart({ series, range, onRangeChange, loading = false }) {
  const data = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(
      undefined,
      range === '7d'
        ? { month: 'short', day: 'numeric', hour: '2-digit' }
        : { hour: '2-digit', minute: '2-digit' },
    );

    return (series ?? []).map((point) => {
      const date = new Date(point.timestamp);

      return {
        label: Number.isNaN(date.getTime()) ? '—' : formatter.format(date),
        responseTimeMs: point.avgResponseTimeMs,
        uptimePct: point.uptimePct,
        totalChecks: point.totalChecks,
      };
    });
  }, [series, range]);

  const hasData = data.some((point) => point.responseTimeMs !== null);

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Response time</h2>
          <p className="text-xs text-slate-500">Average probe latency per bucket.</p>
        </div>
        <div className="inline-flex rounded-lg bg-slate-100 p-1" role="group" aria-label="Chart range">
          {['24h', '7d'].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onRangeChange(option)}
              aria-pressed={range === option}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                range === option
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : hasData ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="latencyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  minTickGap={28}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  width={54}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) =>
                    value >= 1000 ? `${(value / 1000).toFixed(1)}s` : `${Math.round(value)}ms`
                  }
                />
                <Tooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="responseTimeMs"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="url(#latencyFill)"
                  connectNulls
                  dot={false}
                  activeDot={{ r: 4, strokeWidth: 2, fill: '#ffffff' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState
            icon={BarChart3}
            title="No latency data yet"
            description="PulseWatch will plot response times after the next scheduled check."
            className="py-10"
          />
        )}
      </div>
    </div>
  );
}
