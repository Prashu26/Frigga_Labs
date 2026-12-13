import dnsCallback from 'node:dns';
import { lookup as lookupPromise } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import ipaddr from 'ipaddr.js';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const LOCAL_RANGES = new Set(['loopback', 'private', 'linkLocal', 'uniqueLocal', 'carrierGradeNat']);
const DNS_LOOKUP_FAILURE_CODES = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ENODATA']);

function stripIpv6Brackets(hostname) {
  if (hostname.startsWith('[') && hostname.endsWith(']')) {
    return hostname.slice(1, -1);
  }

  return hostname;
}

export function parseHttpUrl(rawUrl) {
  let url;

  try {
    url = new URL(rawUrl);
  } catch {
    throw new AppError(400, 'INVALID_URL', 'Monitor URL must be a valid absolute URL.');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AppError(400, 'INVALID_URL_PROTOCOL', 'Only HTTP and HTTPS URLs are supported.');
  }

  if (url.username || url.password) {
    throw new AppError(400, 'URL_CREDENTIALS_NOT_ALLOWED', 'URLs containing credentials are not allowed.');
  }

  if (!url.hostname) {
    throw new AppError(400, 'INVALID_URL', 'Monitor URL must include a hostname.');
  }

  return url;
}

export function assertAddressAllowed(address, { allowPrivateUrls = env.ALLOW_PRIVATE_URLS } = {}) {
  let parsed;

  try {
    parsed = ipaddr.parse(address);
  } catch {
    throw new AppError(400, 'UNSAFE_URL', 'The hostname resolved to an invalid IP address.');
  }

  if (parsed.kind() === 'ipv6' && parsed.isIPv4MappedAddress()) {
    parsed = parsed.toIPv4Address();
  }

  const range = parsed.range();

  if (range === 'unicast' || (allowPrivateUrls && LOCAL_RANGES.has(range))) {
    return;
  }

  throw new AppError(
    400,
    'UNSAFE_URL',
    'PulseWatch refuses to probe loopback, link-local, private, or reserved network addresses.',
  );
}

export async function assertSafeUrl(
  rawUrl,
  { allowPrivateUrls = env.ALLOW_PRIVATE_URLS, allowUnresolvable = false } = {},
) {
  const url = parseHttpUrl(rawUrl);
  const hostname = stripIpv6Brackets(url.hostname);

  if (net.isIP(hostname)) {
    assertAddressAllowed(hostname, { allowPrivateUrls });
    return url;
  }

  let addresses;

  try {
    addresses = await lookupPromise(hostname, { all: true, verbatim: true });
  } catch (error) {
    if (allowUnresolvable && DNS_LOOKUP_FAILURE_CODES.has(error.code)) {
      return url;
    }

    throw new AppError(
      400,
      'URL_UNRESOLVABLE',
      `PulseWatch could not resolve the hostname "${hostname}".`,
    );
  }

  if (!Array.isArray(addresses) || addresses.length === 0) {
    throw new AppError(
      400,
      'URL_UNRESOLVABLE',
      `PulseWatch could not resolve the hostname "${hostname}".`,
    );
  }

  for (const result of addresses) {
    assertAddressAllowed(result.address, { allowPrivateUrls });
  }

  return url;
}

/**
 * Custom DNS lookup used by Node's HTTP(S) agents. Revalidating at connection
 * time prevents a hostname from resolving to a public address during the
 * preflight check and a private address moments later (DNS rebinding).
 */
export function createGuardedLookup({ allowPrivateUrls = env.ALLOW_PRIVATE_URLS } = {}) {
  return function guardedLookup(hostname, options, callback) {
    const wantsAll = Boolean(options?.all);
    const lookupOptions = { ...(options ?? {}), all: wantsAll };

    dnsCallback.lookup(hostname, lookupOptions, (error, resolved, family) => {
      if (error) {
        callback(error);
        return;
      }

      try {
        const entries = wantsAll
          ? resolved
          : [{ address: resolved, family }];

        if (!Array.isArray(entries) || entries.length === 0) {
          throw new AppError(400, 'UNSAFE_URL', 'The hostname did not resolve to a usable address.');
        }

        for (const entry of entries) {
          assertAddressAllowed(entry.address, { allowPrivateUrls });
        }

        if (wantsAll) {
          callback(null, entries);
          return;
        }

        callback(null, resolved, family);
      } catch (guardError) {
        callback(guardError);
      }
    });
  };
}

export function createGuardedAgents(options = {}) {
  const lookup = createGuardedLookup(options);

  return {
    httpAgent: new http.Agent({ lookup }),
    httpsAgent: new https.Agent({ lookup }),
  };
}
