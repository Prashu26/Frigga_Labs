import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Monitor } from '../models/Monitor.js';
import { probeMonitor } from '../services/probe.service.js';

async function runWithConcurrency(items, concurrency, worker) {
  if (items.length === 0) {
    return;
  }

  let nextIndex = 0;
  const workerCount = Math.min(concurrency, items.length);

  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      await worker(items[currentIndex]);
    }
  });

  await Promise.all(workers);
}

export class MonitorScheduler {
  #tickTimer = null;
  #activeTickPromise = null;
  #tickInProgress = false;
  #started = false;
  #stopped = true;

  constructor({
    tickMs = env.SCHEDULER_TICK_MS,
    concurrency = env.PROBE_CONCURRENCY,
    batchSize = 50,
    probe = probeMonitor,
    clock = () => new Date(),
  } = {}) {
    this.tickMs = tickMs;
    this.concurrency = concurrency;
    this.batchSize = batchSize;
    this.probe = probe;
    this.clock = clock;
  }

  get isRunning() {
    return this.#started;
  }

  start() {
    if (env.NODE_ENV === 'test') {
      logger.debug('Scheduler start skipped in the test environment');
      return false;
    }

    if (this.#started) {
      return false;
    }

    this.#started = true;
    this.#stopped = false;
    logger.info(
      { tickMs: this.tickMs, concurrency: this.concurrency },
      'Monitor scheduler started',
    );
    this.#schedule(0);

    return true;
  }

  async stop() {
    this.#stopped = true;
    this.#started = false;

    if (this.#tickTimer) {
      clearTimeout(this.#tickTimer);
      this.#tickTimer = null;
    }

    if (this.#activeTickPromise) {
      await this.#activeTickPromise.catch(() => {});
    }

    logger.info('Monitor scheduler stopped');
  }

  async runTick() {
    if (this.#tickInProgress) {
      logger.warn('Scheduler tick skipped because the previous tick is still running');
      return {
        skipped: true,
        reason: 'TICK_ALREADY_RUNNING',
        due: 0,
        checked: 0,
        failed: 0,
        errors: 0,
        locked: 0,
      };
    }

    this.#tickInProgress = true;

    try {
      const dueMonitors = await Monitor.find({
        isPaused: false,
        nextCheckAt: { $lte: this.clock() },
      })
        .select('_id')
        .sort({ nextCheckAt: 1 })
        .limit(this.batchSize)
        .lean();

      let checked = 0;
      let failed = 0;
      let errors = 0;
      let locked = 0;

      await runWithConcurrency(dueMonitors, this.concurrency, async (monitor) => {
        try {
          const result = await this.probe(monitor._id, { source: 'scheduler' });

          if (result?.skipped) {
            locked += 1;
            return;
          }

          checked += 1;

          if (result?.check?.status === 'DOWN') {
            failed += 1;
          }
        } catch (error) {
          errors += 1;
          logger.error(
            { err: error, monitorId: String(monitor._id) },
            'Scheduled probe failed unexpectedly',
          );
        }
      });

      const result = {
        skipped: false,
        due: dueMonitors.length,
        checked,
        failed,
        errors,
        locked,
      };

      logger.debug(result, 'Scheduler tick completed');

      return result;
    } finally {
      this.#tickInProgress = false;
    }
  }

  #schedule(delayMs) {
    if (this.#stopped) {
      return;
    }

    this.#tickTimer = setTimeout(() => {
      this.#tickTimer = null;
      this.#activeTickPromise = this.#runLoopIteration();
      this.#activeTickPromise
        .catch((error) => {
          logger.error({ err: error }, 'Scheduler loop failed unexpectedly');
        })
        .finally(() => {
          this.#activeTickPromise = null;
        });
    }, delayMs);

    this.#tickTimer.unref?.();
  }

  async #runLoopIteration() {
    try {
      await this.runTick();
    } finally {
      // The next timer is scheduled only after the current tick settles, so
      // slow probes can never create overlapping scheduler executions.
      if (!this.#stopped) {
        this.#schedule(this.tickMs);
      }
    }
  }
}

export const monitorScheduler = new MonitorScheduler();
