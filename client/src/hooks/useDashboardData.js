import { useCallback, useRef, useState } from 'react';
import { incidentsApi } from '../api/incidents.api.js';
import { monitorsApi } from '../api/monitors.api.js';
import { DASHBOARD_REFRESH_MS } from '../lib/constants.js';
import { usePolling } from './usePolling.js';

const INITIAL_STATE = {
  summary: null,
  monitors: [],
  incidents: [],
  isLoading: true,
  isRefreshing: false,
  error: null,
  lastUpdated: null,
};

export function useDashboardData() {
  const [state, setState] = useState(INITIAL_STATE);
  const inFlightRef = useRef(false);

  const load = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    setState((previous) => ({
      ...previous,
      isLoading: previous.lastUpdated === null && previous.summary === null,
      isRefreshing: true,
    }));

    try {
      const [summary, monitorsResult, incidentsResult] = await Promise.all([
        monitorsApi.summary(),
        monitorsApi.list({ limit: 5 }),
        incidentsApi.list({ status: 'OPEN', limit: 6 }),
      ]);

      setState({
        summary,
        monitors: monitorsResult.monitors,
        incidents: incidentsResult.incidents,
        isLoading: false,
        isRefreshing: false,
        error: null,
        lastUpdated: new Date(),
      });
    } catch (error) {
      setState((previous) => ({
        ...previous,
        isLoading: false,
        isRefreshing: false,
        error,
      }));
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  usePolling(load, DASHBOARD_REFRESH_MS);

  return {
    ...state,
    refresh: load,
    refreshIntervalMs: DASHBOARD_REFRESH_MS,
  };
}
