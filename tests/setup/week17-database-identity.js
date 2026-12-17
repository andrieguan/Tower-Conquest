'use strict';

const EXPECTED_DATABASE = 'tower_conquest_week17_test';

// This root beforeAll runs in the test environment, before test-file hooks and
// tests. setupFiles has already validated the environment before test modules
// (including app/models) can be loaded.
beforeAll(async () => {
  // Unit suites may mock the models module (including the Sequelize
  // singleton), so verify the live connection only for database-backed API
  // suites. This hook is registered first and runs before their file hooks.
  const testPath = expect.getState().testPath || '';
  if (!testPath.split(require('node:path').sep).includes('api')) return;

  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Week 17 integration tests require NODE_ENV=test.');
  }

  if (process.env.DB_NAME !== EXPECTED_DATABASE) {
    throw new Error(`Week 17 integration tests require DB_NAME=${EXPECTED_DATABASE}.`);
  }

  delete process.env.DATABASE_URL;

  // Use the same Sequelize singleton the test files and API application use;
  // leave its pool open for the tests after verifying its connected database.
  const { sequelize } = require('../../src/models');
  const rows = await sequelize.query(
    'SELECT current_database() AS database_name'
  );
  const databaseName = rows[0]?.[0]?.database_name;

  if (databaseName !== EXPECTED_DATABASE) {
    throw new Error('Connected database identity does not match the Week 17 test database.');
  }
});
