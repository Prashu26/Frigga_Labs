import { describe, expect, it } from 'vitest';
import {
  formatDuration,
  formatMs,
  formatPercent,
  formatRootCause,
  getEndpointLabel,
} from './format.js';

describe('formatMs', () => {
  it('renders milliseconds below one second', () => {
    expect(formatMs(0)).toBe('0 ms');
    expect(formatMs(950)).toBe('950 ms');
  });

  it('renders seconds with one decimal above one second', () => {
    expect(formatMs(1500)).toBe('1.5 s');
  });

  it('renders a dash for missing values', () => {
    expect(formatMs(null)).toBe('—');
    expect(formatMs(undefined)).toBe('—');
    expect(formatMs(Number.NaN)).toBe('—');
  });
});

describe('formatPercent', () => {
  it('renders percentages without trailing zeros', () => {
    expect(formatPercent(0)).toBe('0%');
    expect(formatPercent(66.67)).toBe('66.67%');
    expect(formatPercent(12.5)).toBe('12.5%');
  });

  it('treats values at or above 99.95 as a full 100%', () => {
    expect(formatPercent(99.95)).toBe('100%');
    expect(formatPercent(100)).toBe('100%');
  });

  it('renders a dash for missing values', () => {
    expect(formatPercent(null)).toBe('—');
  });
});

describe('formatDuration', () => {
  it('renders seconds, minutes, hours, and days', () => {
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(90)).toBe('1m');
    expect(formatDuration(3725)).toBe('1h 2m');
    expect(formatDuration(90000)).toBe('1d 1h');
  });

  it('renders a dash for missing values', () => {
    expect(formatDuration(null)).toBe('—');
  });
});

describe('getEndpointLabel', () => {
  it('drops the protocol and trailing root slash', () => {
    expect(getEndpointLabel('https://example.com/')).toBe('example.com');
    expect(getEndpointLabel('http://127.0.0.1:5000/api/mock/down')).toBe(
      '127.0.0.1:5000/api/mock/down',
    );
  });

  it('returns unknown for empty input and falls back for invalid URLs', () => {
    expect(getEndpointLabel('')).toBe('Unknown endpoint');
    expect(getEndpointLabel('not a url')).toBe('not a url');
  });
});

describe('formatRootCause', () => {
  it('maps known backend root causes to readable labels', () => {
    expect(formatRootCause('TIMEOUT')).toBe('Probe timed out');
    expect(formatRootCause('HTTP_STATUS_MISMATCH')).toBe('Unexpected HTTP status');
  });

  it('humanizes unknown root causes', () => {
    expect(formatRootCause('SOMETHING_NEW')).toBe('something new');
    expect(formatRootCause(null)).toBe('Unknown failure');
  });
});
