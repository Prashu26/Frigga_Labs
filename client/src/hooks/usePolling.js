import { useEffect, useRef } from 'react';

/**
 * Runs an async task immediately and then on a fixed interval. The next run is
 * scheduled only after the previous one settles, so refreshes never overlap.
 */
export function usePolling(task, intervalMs, { enabled = true, immediate = true } = {}) {
  const taskRef = useRef(task);

  useEffect(() => {
    taskRef.current = task;
  }, [task]);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    let cancelled = false;
    let timerId = null;
    let inFlight = false;

    const schedule = (delay) => {
      if (!cancelled) {
        timerId = window.setTimeout(run, delay);
      }
    };

    const run = async () => {
      if (cancelled || inFlight) {
        return;
      }

      inFlight = true;

      try {
        await taskRef.current();
      } catch {
        // The task owns its error state; the loop must keep running.
      } finally {
        inFlight = false;

        if (!cancelled) {
          schedule(intervalMs);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !inFlight) {
        if (timerId) {
          window.clearTimeout(timerId);
          timerId = null;
        }

        void run();
      }
    };

    if (immediate) {
      void run();
    } else {
      schedule(intervalMs);
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;

      if (timerId) {
        window.clearTimeout(timerId);
      }

      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, intervalMs, immediate]);
}
