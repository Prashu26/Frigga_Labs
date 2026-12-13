import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { incidentsApi } from '../api/incidents.api.js';
import IncidentCard from '../components/incidents/IncidentCard.jsx';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorAlert from '../components/ui/ErrorAlert.jsx';
import InlineNotice from '../components/ui/InlineNotice.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import Select from '../components/ui/Select.jsx';
import Skeleton from '../components/ui/Skeleton.jsx';
import { INCIDENT_STATUS_FILTERS } from '../lib/constants.js';

const PAGE_SIZE = 20;

export default function IncidentsPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [resolvingId, setResolvingId] = useState(null);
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
        const params = { page, limit: PAGE_SIZE };

        if (statusFilter) {
          params.status = statusFilter;
        }

        const result = await incidentsApi.list(params);

        if (requestId === requestRef.current) {
          setIncidents(result.incidents);
          setPagination(result.pagination);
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
    [page, statusFilter],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!pagination) {
      return;
    }

    const lastPage = Math.max(1, pagination.totalPages ?? 1);

    if (page > lastPage) {
      setPage(lastPage);
    }
  }, [pagination, page]);

  const handleFilterChange = (event) => {
    setStatusFilter(event.target.value);
    setPage(1);
  };

  const handleResolve = async (incident) => {
    setResolvingId(incident._id);
    setActionError(null);
    setNotice(null);

    try {
      await incidentsApi.resolve(incident._id);
      setNotice({
        tone: 'success',
        message: `Resolved incident for “${incident.monitor?.name ?? 'monitor'}”.`,
      });
      await load({ silent: true });
    } catch (error) {
      setActionError(error);
    } finally {
      setResolvingId(null);
    }
  };

  const totalPages = pagination?.totalPages ?? 0;
  const total = pagination?.total ?? incidents.length;
  const showInitialSkeleton = isLoading && incidents.length === 0;
  const showEmpty = !isLoading && !loadError && incidents.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reliability"
        title="Incidents"
        description="Review outages and resolve open incidents once service has recovered."
        actions={
          <Button
            variant="secondary"
            icon={RefreshCw}
            loading={isRefreshing}
            onClick={() => load({ silent: true })}
          >
            Refresh
          </Button>
        }
      />

      {loadError && incidents.length > 0 ? (
        <ErrorAlert
          error={loadError}
          title="Could not refresh incidents"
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

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Select
            aria-label="Filter incidents by status"
            value={statusFilter}
            onChange={handleFilterChange}
            containerClassName="sm:w-52"
          >
            {INCIDENT_STATUS_FILTERS.map((option) => (
              <option key={option.value || 'all'} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <p className="text-xs text-slate-400">
            {isLoading ? 'Loading incidents…' : `${total} incident${total === 1 ? '' : 's'}`}
            {isRefreshing ? ' · Refreshing' : ''}
          </p>
        </div>
        {totalPages > 1 ? (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Previous
            </Button>
            <span className="text-xs text-slate-500">
              Page {page} of {totalPages}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            >
              Next
            </Button>
          </div>
        ) : null}
      </Card>

      {loadError && incidents.length === 0 ? (
        <ErrorAlert
          error={loadError}
          title="Could not load incidents"
          onRetry={() => load()}
        />
      ) : null}

      {showInitialSkeleton ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-40 w-full rounded-2xl" />
          ))}
        </div>
      ) : showEmpty ? (
        <EmptyState
          icon={TriangleAlert}
          title={
            statusFilter === 'OPEN'
              ? 'No open incidents'
              : statusFilter === 'RESOLVED'
                ? 'No resolved incidents'
                : 'No incidents recorded'
          }
          description={
            statusFilter === 'OPEN'
              ? 'Every monitor is operating normally. New failures will appear here.'
              : 'Incidents are created automatically when a monitor crosses its failure threshold.'
          }
        />
      ) : (
        <div className="space-y-4">
          {incidents.map((incident) => (
            <IncidentCard
              key={incident._id}
              incident={incident}
              onResolve={incident.status === 'OPEN' ? handleResolve : undefined}
              resolving={resolvingId === incident._id}
            />
          ))}
        </div>
      )}
    </div>
  );
}
