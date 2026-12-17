'use strict';

// Runs the real database-backed API tests but deliberately skips the default
// globalSetup, which wipes its configured database before preparing it.
module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setup/week14-isolated-db.js'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup/jest-teardown.js'],
  testMatch: [
    '<rootDir>/tests/unit/**/*.test.js',
    '<rootDir>/tests/api/**/*.test.js',
  ],
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  coverageDirectory: '<rootDir>/coverage-week14-integration',
};
