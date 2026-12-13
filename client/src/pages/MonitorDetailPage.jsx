import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { incidentsApi } from '../api/incidents.api.js';
import { monitorsApi } from '../api/monitors.api.js';
import ChecksTable from '../components/monitors/ChecksTable.jsx';
import LatencyChart from '../components/monitors/LatencyChart.jsx';
import MonitorFormModal from '../components/monitors/MonitorFormModal.jsx';
import { Badge, StatusBadge } from '../components/ui/Badge.jsx';
import Button, { buttonClasses } from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import ErrorAlert from '../components/ui/ErrorAlert.jsx';
import InlineNotice from '../components/ui/InlineNotice.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import {
  formatDateTime,
  formatDuration,
  formatMs,
  formatPercent,
  formatRelativeTime,
  formatRootCause,
} from '../lib/format.js';

export default function MonitorDetailPage() {
  const { monitorId } = useParams();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null);
  const [checks, setChecks] = useState({ series: [], logs: [] });
  const [incidents, setIncidents] = useState([]);
  const [range, setRange] = useState('24h');
  const [detailLoading, setDetailLoading] = useState(true);
  const [checksLoading, setChecksLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const detailRequestRef = useRef(0);
  const checksRequestRef = useRef(0);

  const loadDetail = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++detailRequestRef.current;

      if (silent) {
        setIsRefreshing(true);
      }

      try {
        const [detailResult, incidentsResult] = await Promise.all([
          monitorsApi.detail(monitorId),
          incidentsApi.list({ monitorId, limit: 10 }),
        ]);

        if (requestId === detailRequestRef.current) {
          setDetail(detailResult);
          setIncidents(incidentsResult.incidents);
          setLoadError(null);
        }
      } catch (error) {
        if (requestId === detailRequestRef.current) {
          setLoadError(error);
        }
      } finally {
        if (requestId === detailRequestRef.current) {
          setDetailLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [monitorId],
  );

  const loadChecks = useCallback(async () => {
    const requestId = ++checksRequestRef.current;
    setChecksLoading(true);

    try {
      const result = await monitorsApi.checks(monitorId, { range, limit: 50 });

      if (requestId === checksRequestRef.current) {
        setChecks(result);
      }
    } catch (error) {
      if (requestId === checksRequestRef.current) {
        setActionError(error);
      }
    } finally {
      if (requestId === checksRequestRef.current) {
        setChecksLoading(false);
      }
    }
  }, [monitorId, range]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    void loadChecks();
  }, [loadChecks]);

  const refreshAll = async () => {
    await Promise.all([loadDetail({ silent: true }), loadChecks()]);
  };

  const monitor = detail?.monitor;
  const metrics = detail?.metrics;
  const openIncident = detail?.openIncident;

  const handleCheckNow = async () => {
    setBusy('check');
    setActionError(null);
    setNotice(null);

    try {
      const result = await monitorsApi.checkNow(monitorId);
      const status = result.check.status;
      const details = [
        `Check finished: ${status} in ${formatMs(result.check.responseTimeMs)}.`,
      ];

      if (result.incidentOpened) {
        details.push('An incident was opened.');
      }

      if (result.incidentResolved) {
        details.push('The open incident was resolved.');
      }

      setNotice({ tone: status === 'UP' ? 'success' : 'warning', message: details.join(' ') });
      await refreshAll();
    } catch (error) {
      setActionError(error);
    } finally {
      setBusy(null);
    }
  };

  const handleTogglePause = async () => {
    setBusy('pause');
    setActionError(null);
    setNotice(null);

    try {
      if (monitor.isPaused) {
        await monitorsApi.resume(monitorId);
        setNotice({ tone: 'success', message: 'Monitor resumed. Checks will run on schedule.' });
      } else {
        await monitorsApi.pause(monitorId);
        setNotice({ tone: 'info', message: 'Monitor paused. Scheduled checks are on hold.' });
      }

      await loadDetail({ silent: true });
    } catch (error) {
      setActionError(error);
    } finally {
      setBusy(null);
    }
  };

  const handleUpdate = async (payload) => {
    await monitorsApi.update(monitorId, payload);
    setEditOpen(false);
    setNotice({ tone: 'success', message: 'Monitor configuration updated.' });
    await refreshAll();
  };

  const handleResolveIncident = async () => {
    if (!openIncident) {
      return;
    }

    setBusy('resolve');
    setActionError(null);
    setNotice(null);

    try {
      await incidentsApi.resolve(openIncident._id);
      setNotice({ tone: 'success', message: 'Incident marked as resolved.' });
      await loadDetail({ silent: true });
    } catch (error) {
      setActionError(error);
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);

    try {
      await monitorsApi.remove(monitorId);
      navigate('/monitors', { replace: true });
    } catch (error) {
      setDeleteError(error);
    } finally {
      setDeleting(false);
    }
  };

  if (detailLoading && !detail) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-20 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28 w-full rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  if (loadError && !detail) {
    return (
      <div className="space-y-6">
        <Link
          to="/monitors"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to monitors
        </Link>
        <ErrorAlert
          error={loadError}
          title={loadError.status === 404 ? 'Monitor not found' : 'Could not load monitor'}
          onRetry={() => loadDetail()}
        />
      </div>
    );
  }

  const lastCheck = metrics?.lastCheck;
  const resolvedIncidents = incidents.filter((incident) => incident.status === 'RESOLVED');

  return (
    <div className="space-y-6">
      <Link
        to="/monitors"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        Back to monitors
      </Link>

      <PageHeader
        eyebrow="Monitor"
        title={monitor.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <span className="break-all font-mono text-xs text-slate-500">{monitor.url}</span>
            <a
              href={monitor.url}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              Open endpoint
              <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
          </span>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="icon"
              icon={RefreshCw}
              loading={isRefreshing}
              onClick={refreshAll}
              aria-label="Refresh monitor"
              title="Refresh"
            />
            <Button
              variant="secondary"
              icon={monitor.isPaused ? Play : Pause}
              loading={busy === 'pause'}
              disabled={Boolean(busy)}
              onClick={handleTogglePause}
            >
              {monitor.isPaused ? 'Resume' : 'Pause'}
            </Button>
            <Button
              icon={Play}
              loading={busy === 'check'}
              disabled={Boolean(busy)}
              onClick={handleCheckNow}
            >
              Check now
            </Button>
            <Button
              variant="secondary"
              size="icon"
              icon={Pencil}
              disabled={Boolean(busy)}
              onClick={() => setEditOpen(true)}
              aria-label="Edit monitor"
              title="Edit"
            />
            <Button
              variant="ghost"
              size="icon"
              icon={Trash2}
              disabled={Boolean(busy)}
              onClick={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
              aria-label="Delete monitor"
              title="Delete"
              className="text-rose-500 hover:bg-rose-50 hover:text-rose-700"
            />
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={monitor.currentStatus} />
        {monitor.isPaused ? <Badge tone="neutral">Paused</Badge> : null}
        <Badge tone="sky">{monitor.method}</Badge>
        <Badge tone={monitor.consecutiveFailures > 0 ? 'rose' : 'neutral'}>
          {monitor.consecutiveFailures} consecutive failure
          {monitor.consecutiveFailures === 1 ? '' : 's'}
        </Badge>
      </div>

      {loadError ? (
        <ErrorAlert
          error={loadError}
          title="Could not refresh monitor"
          onRetry={() => loadDetail({ silent: true })}
        />
      ) : null}

      {actionError ? (
        <ErrorAlert error={actionError} onDismiss={() => setActionError(null)} />
      ) : null}

      {notice ? (
        <InlineNotice tone={notice.tone} onDismiss={() => setNotice(null)}>
          {notice.message}
        </InlineNotice>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Current status"
          value={<StatusBadge status={monitor.currentStatus} />}
          hint={monitor.isPaused ? 'Scheduled checks paused' : 'Latest probe result'}
        />
        <StatCard
          label="Uptime · 24 hours"
          value={formatPercent(metrics?.last24h?.uptimePct)}
          hint={`${metrics?.last24h?.successfulChecks ?? 0} of ${metrics?.last24h?.totalChecks ?? 0} checks successful`}
        />
        <StatCard
          label="Avg response · 24 hours"
          value={formatMs(metrics?.last24h?.avgResponseTimeMs)}
          hint={`7-day average ${formatMs(metrics?.last7d?.avgResponseTimeMs)}`}
        />
        <StatCard
          label="Last check"
          value={formatRelativeTime(lastCheck?.checkedAt ?? monitor.lastCheckedAt)}
          hint={
            lastCheck?.checkedAt
              ? formatDateTime(lastCheck.checkedAt)
              : 'No check has completed yet'
          }
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
        <div className="space-y-6">
          <Card className="p-5">
            <LatencyChart
              series={checks.series}
              range={range}
              onRangeChange={setRange}
              loading={checksLoading}
            />
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Recent checks</h2>
                <p className="text-xs text-slate-500">Newest probe results for this monitor.</p>
              </div>
              <span className="text-xs text-slate-400">{checks.logs.length} shown</span>
            </div>
            <div className="mt-4">
              <ChecksTable logs={checks.logs} loading={checksLoading} />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          {openIncident ? (
            <Card className="border-rose-200 bg-rose-50/70 p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                  <TriangleAlert aria-hidden="true" className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-rose-900">Active incident</h2>
                    <StatusBadge status="OPEN" />
                  </div>
                  <p className="mt-1 text-sm font-medium text-rose-800">
                    {formatRootCause(openIncident.rootCause)}
                  </p>
                  <p className="mt-1 text-xs text-rose-700">
                    Started {formatRelativeTime(openIncident.startedAt)} ·{' '}
                    {openIncident.failedChecksCount ?? 0} failed checks
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={handleResolveIncident}
                  loading={busy === 'resolve'}
                  disabled={Boolean(busy)}
                >
                  Mark resolved
                </Button>
                <Link to="/incidents" className={buttonClasses('secondary', 'sm')}>
                  View incidents
                </Link>
              </div>
            </Card>
          ) : null}

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Configuration</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Interval</dt>
                <dd className="font-medium text-slate-900">
                  {monitor.intervalSec >= 60
                    ? `Every ${monitor.intervalSec / 60} min`
                    : `Every ${monitor.intervalSec}s`}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Expected status</dt>
                <dd className="font-mono text-xs font-medium text-slate-900">
                  HTTP {monitor.expectedStatus}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Timeout</dt>
                <dd className="font-medium text-slate-900">{formatMs(monitor.timeoutMs)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Slow threshold</dt>
                <dd className="font-medium text-slate-900">
                  {formatMs(monitor.latencyThresholdMs)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Failure threshold</dt>
                <dd className="font-medium text-slate-900">
                  {monitor.failureThreshold} check{monitor.failureThreshold === 1 ? '' : 's'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Next check</dt>
                <dd className="text-right font-medium text-slate-900">
                  {monitor.isPaused
                    ? 'Paused'
                    : formatRelativeTime(monitor.nextCheckAt)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-500">Created</dt>
                <dd className="text-right font-medium text-slate-900">
                  {formatDateTime(monitor.createdAt)}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Recent incident history</h2>
            {resolvedIncidents.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 px-3 py-4 text-sm text-slate-500">
                No resolved incidents recorded.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {resolvedIncidents.map((incident) => (
                  <li key={incident._id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <StatusBadge status={incident.status} />
                      <span className="text-xs text-slate-400">
                        {formatDuration(incident.durationSec)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-slate-800">
                      {formatRootCause(incident.rootCause)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Started {formatDateTime(incident.startedAt)} · Resolved{' '}
                      {formatDateTime(incident.resolvedAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <MonitorFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        monitor={monitor}
        onSubmit={handleUpdate}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete monitor?"
        description={`“${monitor.name}” and all of its check history and incidents will be permanently deleted.`}
        confirmLabel="Delete monitor"
        loading={deleting}
        error={deleteError}
      />
    </div>
  );
}
