import { RefreshCw } from 'lucide-react';
import ActiveIncidentsPanel from '../components/dashboard/ActiveIncidentsPanel.jsx';
import MonitorsOverview from '../components/dashboard/MonitorsOverview.jsx';
import SummaryCards from '../components/dashboard/SummaryCards.jsx';
import Button from '../components/ui/Button.jsx';
import ErrorAlert from '../components/ui/ErrorAlert.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import { useDashboardData } from '../hooks/useDashboardData.js';
import { formatTime } from '../lib/format.js';

export default function DashboardPage() {
  const {
    summary,
    monitors,
    incidents,
    isLoading,
    isRefreshing,
    error,
    lastUpdated,
    refresh,
    refreshIntervalMs,
  } = useDashboardData();

  const hasSnapshot = Boolean(summary);
  const intervalSeconds = Math.round(refreshIntervalMs / 1000);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Dashboard"
        description="Live uptime, latency, and incident state across every monitored endpoint."
        actions={
          <>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              Auto-refresh · {intervalSeconds}s
            </span>
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              loading={isRefreshing}
              onClick={refresh}
            >
              Refresh
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorAlert
          error={error}
          title={hasSnapshot ? 'Live refresh failed' : 'Could not load the dashboard'}
          onRetry={refresh}
        />
      ) : null}

      <SummaryCards summary={summary} loading={isLoading && !hasSnapshot} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,1fr)]">
        <MonitorsOverview monitors={monitors} loading={isLoading && !hasSnapshot} />
        <ActiveIncidentsPanel incidents={incidents} loading={isLoading && !hasSnapshot} />
      </div>

      <p className="text-center text-xs text-slate-400">
        {lastUpdated
          ? `Last updated at ${formatTime(lastUpdated)} · Refresh every ${intervalSeconds} seconds`
          : `Waiting for the first snapshot · Refresh every ${intervalSeconds} seconds`}
      </p>
    </div>
  );
}
