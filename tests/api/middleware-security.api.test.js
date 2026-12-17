'use strict';

// Use isolated, non-secret values so this middleware-only suite needs no DB.
process.env.NODE_ENV = 'test';
process.env.CORS_ORIGINS = 'https://allowed.example.test';
process.env.HUB_API_KEY = 'week14-test-hub-key';
process.env.JWT_SECRET = 'week14-test-jwt-secret';

// jest-teardown loads the environment config before this test module in the
// default Jest setup. Pin the test config explicitly so the app uses the
// intended allowlist regardless of setup-file order.
const env = require('../../src/config/env');
env.corsOrigins = ['https://allowed.example.test'];

const { app, request } = require('../setup/helpers');

describe('HTTP security middleware', () => {
  test('trusts exactly the first proxy and enables cross-origin resource policy', async () => {
    expect(app.get('trust proxy')).toBe(1);
    const response = await request(app).get('/api/v1/not-a-route');
    expect(response.status).toBe(404);
    expect(response.headers['cross-origin-resource-policy']).toBe('cross-origin');
  });

  test('grants the configured origin while Hub-key authentication still applies', async () => {
    const response = await request(app)
      .get('/api/v1/results')
      .set('Origin', 'https://allowed.example.test');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('HUB_KEY_REQUIRED');
    expect(response.headers['access-control-allow-origin']).toBe('https://allowed.example.test');
  });

  test('does not grant an unapproved origin', async () => {
    const response = await request(app)
      .get('/api/v1/results')
      .set('Origin', 'https://unapproved.example.test');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('HUB_KEY_REQUIRED');
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('allows requests without an Origin header', async () => {
    const response = await request(app).get('/api/v1/not-a-route');
    expect(response.status).toBe(404);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
