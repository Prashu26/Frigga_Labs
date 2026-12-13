const SLOW_RESPONSE_DELAY_MS = 1500;
const FLAKY_FAILURE_EVERY = 3;

let flakyRequestCount = 0;

function buildPayload(overrides = {}) {
  return {
    service: 'pulswatch-mock',
    timestamp: new Date().toISOString(),
    ...overrides,
  };
}

export function healthy(_request, response) {
  response.status(200).json(buildPayload({ state: 'healthy', message: 'All systems nominal.' }));
}

export async function slow(_request, response) {
  await new Promise((resolve) => {
    setTimeout(resolve, SLOW_RESPONSE_DELAY_MS);
  });

  response.status(200).json(
    buildPayload({
      state: 'slow',
      delayMs: SLOW_RESPONSE_DELAY_MS,
      message: 'This endpoint intentionally responds slowly.',
    }),
  );
}

export function down(_request, response) {
  response.status(503).json(
    buildPayload({
      state: 'down',
      message: 'This endpoint intentionally reports an outage.',
    }),
  );
}

export function flaky(_request, response) {
  flakyRequestCount += 1;

  if (flakyRequestCount % FLAKY_FAILURE_EVERY === 0) {
    response.status(500).json(
      buildPayload({
        state: 'flaky',
        requestNumber: flakyRequestCount,
        message: 'This flaky endpoint fails every third request.',
      }),
    );
    return;
  }

  response.status(200).json(
    buildPayload({
      state: 'flaky',
      requestNumber: flakyRequestCount,
      message: 'This flaky endpoint succeeds most of the time.',
    }),
  );
}
