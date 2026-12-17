'use strict';

// This runs before each test file is loaded. Require an explicit test
// environment and exact dedicated database name before app/models can load.
const EXPECTED_DATABASE = 'tower_conquest_week17_test';

if (process.env.NODE_ENV !== 'test') {
  throw new Error('Week 17 integration tests require NODE_ENV=test.');
}

if (process.env.DB_NAME !== EXPECTED_DATABASE) {
  throw new Error(`Week 17 integration tests require DB_NAME=${EXPECTED_DATABASE}.`);
}

// Test-mode database configuration uses DB_HOST/DB_PORT/DB_NAME and must not
// fall back to a possibly unrelated URL supplied by the caller's environment.
delete process.env.DATABASE_URL;

// Stable test-only application values; no production credentials are needed.
process.env.CORS_ORIGINS = 'https://allowed.example.test';
process.env.HUB_API_KEY = 'week17-integration-hub-key';
process.env.JWT_SECRET = 'week17-integration-jwt-secret';
