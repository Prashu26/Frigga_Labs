import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Radar, RefreshCw, Search } from 'lucide-react';
import { monitorsApi } from '../api/monitors.api.js';
import MonitorCard from '../components/monitors/MonitorCard.jsx';
import MonitorFormModal from '../components/monitors/MonitorFormModal.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorAlert from '../components/ui/ErrorAlert.jsx';
import InlineNotice from '../components/ui/InlineNotice.jsx';
import Input from '../components/ui/Input.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import Select from '../components/ui/Select.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import { useDebouncedValue } from '../hooks/useDebouncedValue.js';
import { MONITOR_STATUS_FILTERS } from '../lib/constants.js';
import { formatMs } from '../lib/format.js';

export default function MonitorsPage() {
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [monitors, setMonitors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const requestRef = useRef(0);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++requestRef.current;

      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      try {
        const params = { limit: 200 };

        if (debouncedSearch.trim()) {
          params.search = debouncedSearch.trim();
        }

        if (statusFilter) {
          params.status = statusFilter;
        }

        const result = await monitorsApi.list(params);

        if (requestId === requestRef.current) {
          setMonitors(result.monitors);
          setLoadError(null);
        }
      } catch (error) {
        if (requestId === requestRef.current) {
          setLoadError(error);
        }
      } finally {
        if (requestId === requestRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [debouncedSearch, statusFilter],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (payload) => {
    const result = await monitorsApi.create(payload);

    setFormOpen(false);
    setNotice({ tone: 'success', message: `Created “${result.monitor.name}”.` });
    await load({ silent: true });
  };

  const handleCheckNow = async (monitor) => {
    setBusy({ id: monitor._id, action: 'check' });
    setActionError(null);
    setNotice(null);

    try {
      const result = await monitorsApi.checkNow(monitor._id);
      const status = result.check.status;
      const details = [
        `Check finished for “${monitor.name}”: ${status} in ${formatMs(result.check.responseTimeMs)}.`,
      ];

      if (result.incidentOpened) {
        details.push('An incident was opened.');
      }

      if (result.incidentResolved) {
        details.push('The open incident was resolved.');
      }

      setNotice({
        tone: status === 'UP' ? 'success' : 'warning',
        message: details.join(' '),
      });
      await load({ silent: true });
    } catch (error) {
      setActionError(error);
    } finally {
      setBusy(null);
    }
  };

  const handleTogglePause = async (monitor) => {
    setBusy({ id: monitor._id, action: 'pause' });
    setActionError(null);
    setNotice(null);

    try {
      if (monitor.isPaused) {
        await monitorsApi.resume(monitor._id);
        setNotice({ tone: 'success', message: `Resumed “${monitor.name}”.` });
      } else {
        await monitorsApi.pause(monitor._id);
        setNotice({ tone: 'info', message: `Paused “${monitor.name}”.` });
      }

      await load({ silent: true });
    } catch (error) {
      setActionError(error);
    } finally {
      setBusy(null);
    }
  };

  const requestDelete = (monitor) => {
    setDeleteError(null);
    setDeleteTarget(monitor);
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    setDeleting(true);
    setDeleteError(null);
    setActionError(null);

    try {
      await monitorsApi.remove(deleteTarget._id);
      setNotice({ tone: 'success', message: `Deleted “${deleteTarget.name}”.` });
      setDeleteTarget(null);
      await load({ silent: true });
    } catch (error) {
      setDeleteError(error);
    } finally {
      setDeleting(false);
    }
  };

  const clearFilters = () => {
    setSearchInput('');
    setStatusFilter('');
  };

  const hasFilters = Boolean(searchInput || statusFilter);
  const showInitialSkeleton = isLoading && monitors.length === 0;
  const showEmpty = !isLoading && !loadError && monitors.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Endpoints"
        title="Monitors"
        description="Create and manage the endpoints PulseWatch probes. Checks run on your configured schedule."
        actions={
          <>
            <Button
              variant="secondary"
              icon={RefreshCw}
              loading={isRefreshing}
              onClick={() => load({ silent: true })}
            >
              Refresh
            </Button>
            <Button icon={Plus} onClick={() => setFormOpen(true)}>
              New monitor
            </Button>
          </>
        }
      />

      {loadError && monitors.length > 0 ? (
        <ErrorAlert
          error={loadError}
          title="Could not refresh monitors"
          onRetry={() => load({ silent: true })}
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

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <Input
              aria-label="Search monitors"
              placeholder="Search by name or URL"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              className="pl-10"
            />
          </div>
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            containerClassName="sm:w-52"
          >
            {MONITOR_STATUS_FILTERS.map((option) => (
              <option key={option.value || 'all'} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          {hasFilters ? (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : null}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          {isLoading ? 'Loading monitors…' : `${monitors.length} monitor${monitors.length === 1 ? '' : 's'} shown`}
          {isRefreshing ? ' · Refreshing' : ''}
        </p>
      </Card>

      {loadError && monitors.length === 0 ? (
        <ErrorAlert
          error={loadError}
          title="Could not load monitors"
          onRetry={() => load()}
        />
      ) : null}

      {showInitialSkeleton ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-64 w-full rounded-2xl" />
          ))}
        </div>
      ) : showEmpty ? (
        <EmptyState
          icon={Radar}
          title={hasFilters ? 'No monitors match your filters' : 'No monitors yet'}
          description={
            hasFilters
              ? 'Try a different search term or clear the status filter.'
              : 'Add an endpoint to start collecting uptime and latency data.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Button icon={Plus} onClick={() => setFormOpen(true)}>
                Create your first monitor
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {monitors.map((monitor) => (
            <MonitorCard
              key={monitor._id}
              monitor={monitor}
              busyAction={busy?.id === monitor._id ? busy.action : null}
              onCheckNow={handleCheckNow}
              onTogglePause={handleTogglePause}
              onDelete={requestDelete}
            />
          ))}
        </div>
      )}

      <MonitorFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleCreate}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete monitor?"
        description={
          deleteTarget
            ? `“${deleteTarget.name}” and all of its check history and incidents will be permanently deleted.`
            : ''
        }
        confirmLabel="Delete monitor"
        loading={deleting}
        error={deleteError}
      />
    </div>
  );
}
