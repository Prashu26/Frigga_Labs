import axios from 'axios';
import { env } from '../config/env.js';
import { ApiError } from './errors.js';
import { tokenStorage } from './tokenStorage.js';

export const api = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 20_000,
  headers: {
    Accept: 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = tokenStorage.get();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

function normalizeError(error) {
  if (error instanceof ApiError) {
    return error;
  }

  const response = error?.response;
  const payload = response?.data?.error;
  const status = response?.status ?? 0;

  if (payload?.message) {
    return new ApiError({
      message: payload.message,
      code: payload.code ?? 'REQUEST_FAILED',
      details: payload.details ?? null,
      status,
    });
  }

  if (!response) {
    if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
      return new ApiError({
        message: 'The request timed out. Please try again.',
        code: 'REQUEST_TIMEOUT',
        status,
      });
    }

    return new ApiError({
      message: 'Could not reach the PulseWatch API. Check that the server is running.',
      code: 'NETWORK_ERROR',
      status,
    });
  }

  return new ApiError({
    message: `The API returned an unexpected response (HTTP ${status}).`,
    code: 'REQUEST_FAILED',
    status,
  });
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalized = normalizeError(error);

    if (normalized.status === 401 && tokenStorage.get()) {
      tokenStorage.clear();
      window.dispatchEvent(new Event('pulswatch:unauthorized'));
    }

    return Promise.reject(normalized);
  },
);

export function unwrap(response) {
  return response.data?.data;
}
