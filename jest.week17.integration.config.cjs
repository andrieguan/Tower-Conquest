'use strict';

// Dedicated Week 17 integration configuration. It intentionally does not use
// Jest's default global setup, which wipes and rebuilds the configured schema.
module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setup/week17-isolated-db.js'],
  setupFilesAfterEnv: [
    '<rootDir>/tests/setup/week17-database-identity.js',
    '<rootDir>/tests/setup/jest-teardown.js',
  ],
  testMatch: [
    '<rootDir>/tests/unit/**/*.test.js',
    '<rootDir>/tests/api/**/*.test.js',
  ],
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
  coverageDirectory: '<rootDir>/coverage-week17-integration',
};
