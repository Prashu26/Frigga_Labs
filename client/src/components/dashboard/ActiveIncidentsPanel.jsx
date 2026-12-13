import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  formatDuration,
  formatRelativeTime,
  formatRootCause,
} from '../../lib/format.js';
import Card from '../ui/Card.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import Skeleton from '../ui/Skeleton.jsx';

export default function ActiveIncidentsPanel({ incidents, loading = false }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Active incidents</h2>
          <p className="text-xs text-slate-500">Open failures that need recovery.</p>
        </div>
        <Link
          to="/incidents"
          className="inline-flex items-center gap-1 rounded text-xs font-semibold text-emerald-700 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          View all
          <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 2 }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full" />
          ))}
        </div>
      ) : incidents.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={ShieldCheck}
            title="No active incidents"
            description="Every monitor is operating normally right now."
          />
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {incidents.map((incident) => (
            <li key={incident._id} className="px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {incident.monitor ? (
                    <Link
                      to={`/monitors/${incident.monitor._id}`}
                      className="truncate text-sm font-semibold text-slate-900 hover:text-emerald-700"
                    >
                      {incident.monitor.name}
                    </Link>
                  ) : (
                    <p className="text-sm font-semibold text-slate-900">Deleted monitor</p>
                  )}
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatRootCause(incident.rootCause)}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-700 ring-1 ring-inset ring-rose-600/20">
                  Open
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                <span>{formatRelativeTime(incident.startedAt)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {formatDuration(
                    Math.max(0, (Date.now() - new Date(incident.startedAt).getTime()) / 1000),
                  )}{' '}
                  ongoing
                </span>
                <span aria-hidden="true">·</span>
                <span>{incident.failedChecksCount ?? 0} failed checks</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
