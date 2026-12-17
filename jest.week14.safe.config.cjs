'use strict';

// Database-free verification configuration. It intentionally omits the
// destructive globalSetup used by the default Jest configuration.
module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setup/safe-test-env.js'],
  testMatch: [
    '<rootDir>/tests/unit/**/*.test.js',
    '<rootDir>/tests/api/middleware-security.api.test.js',
    '<rootDir>/tests/api/docs.api.test.js',
  ],
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  coverageDirectory: '<rootDir>/coverage-week14-safe',
};
