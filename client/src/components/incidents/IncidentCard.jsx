import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  formatDateTime,
  formatDuration,
  formatRelativeTime,
  formatRootCause,
} from '../../lib/format.js';
import { StatusBadge } from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import Card from '../ui/Card.jsx';

export default function IncidentCard({ incident, onResolve, resolving = false }) {
  const open = incident.status === 'OPEN';

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={incident.status} />
            <span className="text-xs text-slate-400">
              Started {formatRelativeTime(incident.startedAt)}
            </span>
          </div>
          <h3 className="mt-2 text-base font-semibold text-slate-900">
            {incident.monitor ? (
              <Link
                to={`/monitors/${incident.monitor._id}`}
                className="inline-flex items-center gap-1 rounded hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                {incident.monitor.name}
                <ArrowUpRight aria-hidden="true" className="h-4 w-4 text-slate-300" />
              </Link>
            ) : (
              'Deleted monitor'
            )}
          </h3>
          <p className="mt-1 text-sm text-slate-600">{formatRootCause(incident.rootCause)}</p>
        </div>

        {open && onResolve ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onResolve(incident)}
            loading={resolving}
          >
            Resolve
          </Button>
        ) : null}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-4">
        <div>
          <dt className="font-semibold uppercase tracking-wide text-slate-400">Started</dt>
          <dd className="mt-1 text-slate-700">{formatDateTime(incident.startedAt)}</dd>
        </div>
        <div>
          <dt className="font-semibold uppercase tracking-wide text-slate-400">
            {open ? 'Ongoing' : 'Duration'}
          </dt>
          <dd className="mt-1 text-slate-700">
            {open
              ? formatDuration(
                  Math.max(0, (Date.now() - new Date(incident.startedAt).getTime()) / 1000),
                )
              : formatDuration(incident.durationSec)}
          </dd>
        </div>
        <div>
          <dt className="font-semibold uppercase tracking-wide text-slate-400">Failed checks</dt>
          <dd className="mt-1 text-slate-700">{incident.failedChecksCount ?? 0}</dd>
        </div>
        <div>
          <dt className="font-semibold uppercase tracking-wide text-slate-400">
            {open ? 'Status' : 'Resolved'}
          </dt>
          <dd className="mt-1 text-slate-700">
            {open ? 'Awaiting recovery' : formatDateTime(incident.resolvedAt)}
          </dd>
        </div>
      </dl>
    </Card>
  );
}
