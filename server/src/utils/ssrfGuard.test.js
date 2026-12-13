import { beforeEach, describe, expect, it, vi } from 'vitest';
import dns from 'node:dns';
import { lookup } from 'node:dns/promises';
import {
  assertAddressAllowed,
  assertSafeUrl,
  createGuardedLookup,
  parseHttpUrl,
} from './ssrfGuard.js';

vi.mock('node:dns/promises', () => ({ lookup: vi.fn() }));
vi.mock('node:dns', () => ({ default: { lookup: vi.fn() } }));

function captureError(callback) {
  try {
    callback();
  } catch (error) {
    return error;
  }

  throw new Error('Expected the callback to throw, but it returned normally.');
}

function dnsResult(address, family = 4) {
  return [{ address, family }];
}

beforeEach(() => {
  lookup.mockReset();
  dns.lookup.mockReset();
});

describe('parseHttpUrl', () => {
  it('accepts HTTP and HTTPS URLs with paths and queries', () => {
    const url = parseHttpUrl('https://api.example.com/health?deep=true');

    expect(url.protocol).toBe('https:');
    expect(url.hostname).toBe('api.example.com');
    expect(url.pathname).toBe('/health');
    expect(url.search).toBe('?deep=true');
  });

  it('rejects non-HTTP protocols', () => {
    expect(captureError(() => parseHttpUrl('ftp://example.com/file'))).toMatchObject({
      name: 'AppError',
      statusCode: 400,
      code: 'INVALID_URL_PROTOCOL',
    });

    expect(captureError(() => parseHttpUrl('file:///etc/passwd'))).toMatchObject({
      code: 'INVALID_URL_PROTOCOL',
    });
  });

  it('rejects URLs that carry credentials', () => {
    expect(captureError(() => parseHttpUrl('https://user:secret@example.com'))).toMatchObject({
      code: 'URL_CREDENTIALS_NOT_ALLOWED',
    });
  });

  it('rejects malformed and hostname-less URLs', () => {
    expect(captureError(() => parseHttpUrl('not a url'))).toMatchObject({
      code: 'INVALID_URL',
    });

    expect(captureError(() => parseHttpUrl('https://'))).toMatchObject({
      code: 'INVALID_URL',
    });
  });
});

describe('assertAddressAllowed', () => {
  it('allows public unicast IPv4 and IPv6 addresses', () => {
    for (const address of [
      '93.184.216.34',
      '8.8.8.8',
      '2001:4860:4860::8888',
      '2606:4700:4700::1111',
      '::ffff:8.8.8.8',
    ]) {
      expect(() => assertAddressAllowed(address, { allowPrivateUrls: false })).not.toThrow();
    }
  });

  it.each([
    ['loopback IPv4', '127.0.0.1'],
    ['loopback range', '127.20.30.40'],
    ['loopback IPv6', '::1'],
    ['RFC1918 /8', '10.10.10.10'],
    ['RFC1918 /12', '172.16.0.9'],
    ['RFC1918 /16', '192.168.1.20'],
    ['link-local metadata address', '169.254.169.254'],
    ['IPv6 link-local', 'fe80::1'],
    ['carrier-grade NAT', '100.64.0.1'],
    ['IPv6 unique-local', 'fc00::1'],
    ['IPv4-mapped loopback', '::ffff:127.0.0.1'],
    ['unspecified address', '0.0.0.0'],
    ['broadcast address', '255.255.255.255'],
  ])('blocks %s', (_label, address) => {
    expect(captureError(() => assertAddressAllowed(address, { allowPrivateUrls: false }))).toMatchObject({
      name: 'AppError',
      statusCode: 400,
      code: 'UNSAFE_URL',
    });
  });

  it('allows local ranges only when private URLs are explicitly enabled', () => {
    for (const address of [
      '127.0.0.1',
      '10.1.2.3',
      '172.31.255.254',
      '192.168.0.1',
      '169.254.1.1',
      '100.64.1.1',
      '::1',
      'fe80::1',
      'fc00::1',
    ]) {
      expect(() => assertAddressAllowed(address, { allowPrivateUrls: true })).not.toThrow();
    }

    // Reserved addresses stay blocked even when private ranges are allowed.
    expect(captureError(() => assertAddressAllowed('0.0.0.0', { allowPrivateUrls: true }))).toMatchObject({
      code: 'UNSAFE_URL',
    });
  });

  it('rejects values that are not IP addresses', () => {
    expect(captureError(() => assertAddressAllowed('999.1.1.1'))).toMatchObject({
      code: 'UNSAFE_URL',
    });
  });
});

describe('assertSafeUrl', () => {
  it('accepts public literal addresses', async () => {
    await expect(
      assertSafeUrl('https://93.184.216.34/health', { allowPrivateUrls: false }),
    ).resolves.toBeInstanceOf(URL);
  });

  it('blocks private literal addresses by default but allows them when configured', async () => {
    await expect(
      assertSafeUrl('http://127.0.0.1:5000/api/mock/healthy', { allowPrivateUrls: false }),
    ).rejects.toMatchObject({ code: 'UNSAFE_URL' });

    await expect(
      assertSafeUrl('http://127.0.0.1:5000/api/mock/healthy', { allowPrivateUrls: true }),
    ).resolves.toBeInstanceOf(URL);
  });

  it('strips IPv6 brackets before validating loopback addresses', async () => {
    await expect(
      assertSafeUrl('http://[::1]:5000/health', { allowPrivateUrls: false }),
    ).rejects.toMatchObject({ code: 'UNSAFE_URL' });

    await expect(
      assertSafeUrl('http://[::ffff:192.168.0.10]/health', { allowPrivateUrls: false }),
    ).rejects.toMatchObject({ code: 'UNSAFE_URL' });
  });

  it('validates every address a hostname resolves to', async () => {
    lookup.mockResolvedValue(dnsResult('93.184.216.34'));

    await expect(
      assertSafeUrl('https://api.example.com/health', { allowPrivateUrls: false }),
    ).resolves.toBeInstanceOf(URL);

    lookup.mockResolvedValue(dnsResult('10.0.0.5'));

    await expect(
      assertSafeUrl('https://internal.example.com/health', { allowPrivateUrls: false }),
    ).rejects.toMatchObject({ code: 'UNSAFE_URL' });

    lookup.mockResolvedValue([
      { address: '93.184.216.34', family: 4 },
      { address: '192.168.1.10', family: 4 },
    ]);

    await expect(
      assertSafeUrl('https://rebind.example.com/health', { allowPrivateUrls: false }),
    ).rejects.toMatchObject({ code: 'UNSAFE_URL' });
  });

  it('blocks a hostname that resolves to IPv6 loopback', async () => {
    lookup.mockResolvedValue(dnsResult('::1', 6));

    await expect(
      assertSafeUrl('https://localhost.example.com/health', { allowPrivateUrls: false }),
    ).rejects.toMatchObject({ code: 'UNSAFE_URL' });
  });

  it('surfaces DNS failures unless the caller allows unresolved hosts', async () => {
    const dnsFailure = Object.assign(new Error('getaddrinfo ENOTFOUND'), {
      code: 'ENOTFOUND',
    });

    lookup.mockRejectedValue(dnsFailure);

    await expect(
      assertSafeUrl('https://missing.example.com/health', { allowPrivateUrls: false }),
    ).rejects.toMatchObject({ code: 'URL_UNRESOLVABLE' });

    await expect(
      assertSafeUrl('https://missing.example.com/health', {
        allowPrivateUrls: false,
        allowUnresolvable: true,
      }),
    ).resolves.toBeInstanceOf(URL);
  });

  it('rejects hostnames that resolve to an empty address list', async () => {
    lookup.mockResolvedValue([]);

    await expect(
      assertSafeUrl('https://empty.example.com/health', { allowPrivateUrls: false }),
    ).rejects.toMatchObject({ code: 'URL_UNRESOLVABLE' });
  });
});

describe('createGuardedLookup', () => {
  it('rejects private addresses at connection time', async () => {
    dns.lookup.mockImplementation((_hostname, _options, callback) => {
      callback(null, '127.0.0.1', 4);
    });

    const guardedLookup = createGuardedLookup({ allowPrivateUrls: false });

    const error = await new Promise((resolve) => {
      guardedLookup('rebind.example.com', {}, (lookupError) => resolve(lookupError));
    });

    expect(error).toMatchObject({ code: 'UNSAFE_URL' });
  });

  it('returns resolved addresses when the guard allows them', async () => {
    dns.lookup.mockImplementation((_hostname, _options, callback) => {
      callback(null, '93.184.216.34', 4);
    });

    const guardedLookup = createGuardedLookup({ allowPrivateUrls: false });

    const result = await new Promise((resolve, reject) => {
      guardedLookup('api.example.com', {}, (error, address, family) => {
        if (error) {
          reject(error);
          return;
        }

        resolve({ address, family });
      });
    });

    expect(result).toEqual({ address: '93.184.216.34', family: 4 });
  });
});
