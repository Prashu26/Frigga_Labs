import {
  CirclePause,
  CirclePlay,
  RefreshCw,
  Trash2,
  ChevronRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatMs, formatPercent, formatRelativeTime, getEndpointLabel } from '../../lib/format.js';
import Button from '../ui/Button.jsx';
import Card from '../ui/Card.jsx';
import { Badge, StatusBadge } from '../ui/Badge.jsx';

export default function MonitorCard({ monitor, busyAction, onCheckNow, onTogglePause, onDelete }) {
  const metrics = monitor.metrics;
  const lastCheck = metrics?.lastCheck;
  const paused = monitor.isPaused;

  return (
    <Card className="flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={monitor.currentStatus} />
          {paused ? (
            <Badge tone="neutral">Paused</Badge>
          ) : null}
          <Badge tone="sky">{monitor.method}</Badge>
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          icon={RefreshCw}
          loading={busyAction === 'check'}
          disabled={Boolean(busyAction)}
          onClick={() => onCheckNow(monitor)}
          aria-label={`Check ${monitor.name} now`}
          title="Check now"
        />
      </div>

      <div className="mt-4 min-w-0">
        <Link
          to={`/monitors/${monitor._id}`}
          className="group inline-flex max-w-full items-center gap-1 rounded text-base font-semibold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          <span className="truncate">{monitor.name}</span>
          <ChevronRight
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-emerald-600"
          />
        </Link>
        <p className="mt-1 truncate font-mono text-xs text-slate-500" title={monitor.url}>
          {getEndpointLabel(monitor.url)}
        </p>
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4">
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Uptime 24h
          </dt>
          <dd className="mt-1 text-sm font-semibold text-slate-900">
            {formatPercent(metrics?.uptimePct)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Avg response
          </dt>
          <dd className="mt-1 text-sm font-semibold text-slate-900">
            {formatMs(metrics?.avgResponseTimeMs)}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Last check
          </dt>
          <dd className="mt-1 text-sm font-semibold text-slate-900">
            {formatRelativeTime(lastCheck?.checkedAt ?? monitor.lastCheckedAt)}
          </dd>
        </div>
      </dl>

      {!paused && monitor.currentStatus === 'DOWN' && lastCheck?.errorMessage ? (
        <p className="mt-3 line-clamp-2 rounded-lg bg-rose-50 px-2.5 py-2 text-xs text-rose-700">
          {lastCheck.errorMessage}
        </p>
      ) : null}

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <Link
          to={`/monitors/${monitor._id}`}
          className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
        >
          View details
        </Link>
        <div className="flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            icon={paused ? CirclePlay : CirclePause}
            loading={busyAction === 'pause'}
            disabled={Boolean(busyAction)}
            onClick={() => onTogglePause(monitor)}
            aria-label={paused ? `Resume ${monitor.name}` : `Pause ${monitor.name}`}
            title={paused ? 'Resume monitor' : 'Pause monitor'}
          />
          <Button
            size="icon-sm"
            variant="ghost"
            icon={Trash2}
            disabled={Boolean(busyAction)}
            onClick={() => onDelete(monitor)}
            aria-label={`Delete ${monitor.name}`}
            title="Delete monitor"
            className="text-rose-500 hover:bg-rose-50 hover:text-rose-700"
          />
        </div>
      </div>
    </Card>
  );
}
