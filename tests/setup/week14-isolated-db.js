'use strict';

process.env.NODE_ENV = 'test';
process.env.CORS_ORIGINS = 'https://allowed.example.test';
process.env.HUB_API_KEY = 'week14-integration-hub-key';
process.env.JWT_SECRET = 'week14-integration-jwt-secret';

if (process.env.DB_NAME !== 'tower_conquest_week14_test') {
  throw new Error('Week 14 integration tests require the explicitly prepared tower_conquest_week14_test database.');
}

if (process.env.DB_NAME === 'tower_conquest_phase1_test' || !process.env.DB_NAME.endsWith('_test')) {
  throw new Error('Refusing to run Week 14 integration tests against a non-isolated database.');
}
