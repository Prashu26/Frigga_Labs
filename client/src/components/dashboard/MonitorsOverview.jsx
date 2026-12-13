import { ArrowUpRight, Radar } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  formatMs,
  formatPercent,
  formatRelativeTime,
  getEndpointLabel,
} from '../../lib/format.js';
import { buttonClasses } from '../ui/Button.jsx';
import Card from '../ui/Card.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { StatusBadge } from '../ui/Badge.jsx';
import Skeleton from '../ui/Skeleton.jsx';

export default function MonitorsOverview({ monitors, loading = false }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Monitors</h2>
          <p className="text-xs text-slate-500">Latest status across your endpoints.</p>
        </div>
        <Link to="/monitors" className={buttonClasses('secondary', 'sm')}>
          View all
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : monitors.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={Radar}
            title="No monitors yet"
            description="Add your first endpoint to start collecting uptime and latency data."
            action={
              <Link to="/monitors" className={buttonClasses('primary', 'sm')}>
                Create a monitor
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {monitors.map((monitor) => (
            <li key={monitor._id}>
              <Link
                to={`/monitors/${monitor._id}`}
                className="group flex items-center gap-4 px-5 py-3.5 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                      {monitor.name}
                    </span>
                    {monitor.isPaused ? (
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                        Paused
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
                    {getEndpointLabel(monitor.url)}
                  </p>
                </div>
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-semibold text-slate-900">
                    {formatPercent(monitor.metrics?.uptimePct)}
                  </p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">uptime</p>
                </div>
                <div className="hidden w-24 text-right md:block">
                  <p className="text-sm font-semibold text-slate-900">
                    {formatMs(monitor.metrics?.avgResponseTimeMs)}
                  </p>
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">avg</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge status={monitor.currentStatus} />
                  <span className="text-[10px] text-slate-400">
                    {formatRelativeTime(
                      monitor.metrics?.lastCheck?.checkedAt ?? monitor.lastCheckedAt,
                    )}
                  </span>
                </div>
                <ArrowUpRight
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-emerald-600"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
