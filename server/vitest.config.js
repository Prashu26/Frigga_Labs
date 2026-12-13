import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'pulswatch-phase-4-test-secret-at-least-32-chars',
      LOG_LEVEL: 'silent',
      // Probe lifecycle tests use a loopback HTTP server. The SSRF unit tests
      // pass an explicit allowPrivateUrls option instead of relying on this.
      ALLOW_PRIVATE_URLS: 'true',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/pulswatch-test-placeholder',
      SCHEDULER_TICK_MS: '1000',
    },
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
