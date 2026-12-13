import { Activity, Radar, Timer, TriangleAlert } from 'lucide-react';
import { formatMs, formatPercent } from '../../lib/format.js';
import StatCard from '../ui/StatCard.jsx';

export default function SummaryCards({ summary, loading = false }) {
  const statusCounts = summary?.statusCounts ?? {};
  const up = statusCounts.UP ?? 0;
  const degraded = statusCounts.DEGRADED ?? 0;
  const down = statusCounts.DOWN ?? 0;
  const activeIncidents = summary?.activeIncidents ?? 0;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Monitors"
        value={summary?.totalMonitors ?? '—'}
        hint={`${up} up · ${degraded} degraded · ${down} down`}
        icon={Radar}
        tone="sky"
        loading={loading}
      />
      <StatCard
        label="Uptime · 24 hours"
        value={formatPercent(summary?.uptime24h)}
        hint={`${summary?.totalChecks24h ?? 0} checks recorded`}
        icon={Activity}
        tone="emerald"
        loading={loading}
      />
      <StatCard
        label="Avg response · 24 hours"
        value={formatMs(summary?.avgResponseTimeMs24h)}
        hint="Across every monitor"
        icon={Timer}
        tone="slate"
        loading={loading}
      />
      <StatCard
        label="Active incidents"
        value={activeIncidents}
        hint={activeIncidents > 0 ? 'Needs attention' : 'All clear'}
        icon={TriangleAlert}
        tone={activeIncidents > 0 ? 'rose' : 'emerald'}
        loading={loading}
      />
    </div>
  );
}
