import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { signAccessToken } from '../utils/jwt.js';

const app = createApp();
const userId = new mongoose.Types.ObjectId().toString();
const token = signAccessToken({ _id: userId, email: 'validation-suite@pulswatch.test' });

function authorized(requestBuilder) {
  return requestBuilder.set('Authorization', `Bearer ${token}`);
}

function detailsByField(body) {
  return Object.fromEntries(
    (body?.error?.details ?? []).map((detail) => [detail.field, detail.message]),
  );
}

function expectValidationEnvelope(response) {
  expect(response.status).toBe(400);
  expect(response.body).toMatchObject({
    success: false,
    error: {
      code: 'VALIDATION_ERROR',
      message: 'One or more request fields are invalid.',
    },
  });
  expect(Array.isArray(response.body.error.details)).toBe(true);
  expect(response.body.error.details.length).toBeGreaterThan(0);
  expect(response.body.error.details).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        field: expect.any(String),
        message: expect.any(String),
        code: expect.any(String),
      }),
    ]),
  );
}

describe('Zod request validation', () => {
  it('returns field-level details for invalid registration bodies', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
      role: 'admin',
    });

    expectValidationEnvelope(response);

    const fields = detailsByField(response.body);

    expect(fields.name).toBe('Name must contain at least 2 characters');
    expect(fields.email).toBe('Enter a valid email address');
    expect(fields.password).toBe('Password must contain at least 8 characters');
    expect(fields.request).toMatch(/unrecognized/i);

    expect(response.body.error.details).toContainEqual(
      expect.objectContaining({ field: 'request', code: 'unrecognized_keys' }),
    );
  });

  it('validates login bodies before hitting the auth service', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'still-not-an-email',
      password: '',
    });

    expectValidationEnvelope(response);

    const fields = detailsByField(response.body);

    expect(fields.email).toBe('Enter a valid email address');
    expect(fields.password).toBe('Password is required');
  });

  it('rejects out-of-range monitor settings with one detail per field', async () => {
    const response = await authorized(request(app).post('/api/monitors')).send({
      name: 'x',
      url: 'ftp://example.com/file',
      method: 'DELETE',
      expectedStatus: 900,
      timeoutMs: 100,
      latencyThresholdMs: 0,
      intervalSec: 45,
      failureThreshold: 0,
      isPaused: 'yes',
    });

    expectValidationEnvelope(response);

    const fields = detailsByField(response.body);

    expect(Object.keys(fields).sort()).toEqual(
      [
        'expectedStatus',
        'failureThreshold',
        'intervalSec',
        'isPaused',
        'latencyThresholdMs',
        'method',
        'name',
        'timeoutMs',
        'url',
      ].sort(),
    );
    expect(fields.name).toBe('Monitor name must contain at least 2 characters');
    expect(fields.url).toBe('URL must be a valid HTTP or HTTPS URL');
    expect(fields.timeoutMs).toContain('500');
    expect(fields.failureThreshold).toContain('1');
    expect(fields.latencyThresholdMs).toContain('1');
  });

  it('validates list query parameters and coerces numeric limits', async () => {
    const monitorId = new mongoose.Types.ObjectId().toString();

    const [monitorList, checksList, incidentList] = await Promise.all([
      authorized(request(app).get('/api/monitors')).query({ limit: 500, status: 'BROKEN' }),
      authorized(request(app).get(`/api/monitors/${monitorId}/checks`)).query({
        range: '30d',
        limit: 0,
      }),
      authorized(request(app).get('/api/incidents')).query({
        page: 0,
        limit: 101,
        status: 'WRONG',
      }),
    ]);

    for (const response of [monitorList, checksList, incidentList]) {
      expectValidationEnvelope(response);
    }

    expect(Object.keys(detailsByField(monitorList.body)).sort()).toEqual(['limit', 'status']);
    expect(Object.keys(detailsByField(checksList.body)).sort()).toEqual(['limit', 'range']);
    expect(Object.keys(detailsByField(incidentList.body)).sort()).toEqual([
      'limit',
      'page',
      'status',
    ]);
  });

  it('rejects malformed identifiers in path params', async () => {
    const response = await authorized(request(app).get('/api/monitors/not-an-object-id'));

    expectValidationEnvelope(response);
    expect(detailsByField(response.body).monitorId).toBe(
      'Monitor ID must be a valid 24-character MongoDB identifier',
    );
  });

  it('returns a dedicated error for malformed JSON bodies', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'The request body contains malformed JSON.',
        details: null,
      },
    });
  });

  it('uses the same envelope for authentication failures', async () => {
    const missing = await request(app).get('/api/monitors');
    const invalid = await request(app)
      .get('/api/monitors')
      .set('Authorization', 'Bearer not-a-jwt');

    expect(missing.status).toBe(401);
    expect(missing.body).toEqual({
      success: false,
      error: {
        code: 'AUTH_REQUIRED',
        message: 'Sign in to access this resource.',
        details: null,
      },
    });

    expect(invalid.status).toBe(401);
    expect(invalid.body.error).toMatchObject({ code: 'INVALID_TOKEN' });
  });
});
