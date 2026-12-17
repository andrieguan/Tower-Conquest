'use strict';

function setEnvironment(values) {
  const previous = new Map();
  const keys = new Set([
    'NODE_ENV', 'DATABASE_URL', 'DB_SSL', 'DB_HOST', 'DB_PORT', 'DB_NAME',
    'DB_USER', 'DB_PASSWORD', 'HUB_API_KEY', 'JWT_SECRET',
  ]);
  for (const [key, value] of Object.entries(values)) keys.add(key);
  for (const key of keys) {
    previous.set(key, process.env[key]);
    delete process.env[key];
  }
  Object.assign(process.env, values);
  return () => {
    for (const key of keys) {
      const value = previous.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    jest.dontMock('dotenv');
    jest.resetModules();
  };
}

function loadProductionDatabaseConfig(databaseUrl, extraEnvironment = {}) {
  const values = {
    NODE_ENV: 'production',
    DB_SSL: 'true',
    HUB_API_KEY: 'week14-hub-test-value',
    JWT_SECRET: 'week14-jwt-test-value',
    ...extraEnvironment,
  };
  if (databaseUrl !== undefined) values.DATABASE_URL = databaseUrl;

  const restore = setEnvironment(values);
  try {
    jest.doMock('dotenv', () => ({ config: jest.fn() }));
    let config;
    jest.isolateModules(() => {
      config = require('../../src/config/database').production;
    });
    return config;
  } finally {
    restore();
  }
}

function captureConfigurationError(databaseUrl) {
  try {
    loadProductionDatabaseConfig(databaseUrl);
  } catch (error) {
    return error;
  }
  throw new Error('Expected production database configuration to fail.');
}

describe('database configuration', () => {
  afterEach(() => jest.resetModules());

  test('production parses DATABASE_URL and enforces strict TLS without passing URL SSL overrides to pg', () => {
    const restore = setEnvironment({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://safe-user:safe-password@db.example.test:5432/tower?sslmode=require',
      DB_SSL: 'true',
      HUB_API_KEY: 'week14-hub-test-value',
      JWT_SECRET: 'week14-jwt-test-value',
    });
    try {
      jest.doMock('dotenv', () => ({ config: jest.fn() }));
      jest.isolateModules(() => {
        const env = require('../../src/config/env');
        const config = require('../../src/config/database').production;
        expect(env.databaseUrl).toBe('postgresql://safe-user:safe-password@db.example.test:5432/tower?sslmode=require');
        expect(env.db.name).toBeUndefined();
        expect(config).not.toHaveProperty('use_env_variable');
        expect(config).toMatchObject({
          username: 'safe-user',
          password: 'safe-password',
          database: 'tower',
          host: 'db.example.test',
          port: 5432,
          dialectOptions: { ssl: { rejectUnauthorized: true } },
        });
      });
    } finally {
      restore();
    }
  });

  test('production rejects an insecure sslmode in DATABASE_URL', () => {
    const restore = setEnvironment({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://safe-user:safe-password@db.example.test/tower?sslmode=no-verify',
      DB_SSL: 'true',
      HUB_API_KEY: 'week14-hub-test-value',
      JWT_SECRET: 'week14-jwt-test-value',
    });
    try {
      jest.doMock('dotenv', () => ({ config: jest.fn() }));
      jest.isolateModules(() => {
        expect(() => require('../../src/config/database')).toThrow(/unsupported or insecure sslmode/);
      });
    } finally {
      restore();
    }
  });

  test('production refuses to initialize when DB_SSL is not true', () => {
    const restore = setEnvironment({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://safe-user:safe-password@db.example.test/tower',
      DB_SSL: 'false',
      HUB_API_KEY: 'week14-hub-test-value',
      JWT_SECRET: 'week14-jwt-test-value',
    });
    try {
      jest.doMock('dotenv', () => ({ config: jest.fn() }));
      jest.isolateModules(() => {
        expect(() => require('../../src/config/database')).toThrow(/DB_SSL=true/);
      });
    } finally {
      restore();
    }
  });

  test('production fails clearly when DATABASE_URL is missing', () => {
    const restore = setEnvironment({
      NODE_ENV: 'production',
      DB_HOST: '127.0.0.1',
      DB_PORT: '5432',
      DB_NAME: 'local_db',
      DB_USER: 'local_user',
      DB_PASSWORD: 'local_password',
      HUB_API_KEY: 'week14-hub-test-value',
      JWT_SECRET: 'week14-jwt-test-value',
    });
    try {
      jest.doMock('dotenv', () => ({ config: jest.fn() }));
      jest.isolateModules(() => {
        expect(() => require('../../src/config/database')).toThrow(/DATABASE_URL for production/);
      });
    } finally {
      restore();
    }
  });

  test('decodes valid URL-encoded credentials exactly once and accepts a Render DNS hostname', () => {
    const config = loadProductionDatabaseConfig(
      'postgresql://quiz%40host:pa%3Ass%2521@dpg-abc123-a.oregon-postgres.render.com/tower?sslmode=require'
    );

    expect(config).toMatchObject({
      username: 'quiz@host',
      password: 'pa:ss%21',
      database: 'tower',
      host: 'dpg-abc123-a.oregon-postgres.render.com',
      port: 5432,
      dialectOptions: { ssl: { rejectUnauthorized: true } },
    });
  });

  test.each([
    ['empty label', 'db..example.test'],
    ['leading hyphen', '-db.example.test'],
    ['trailing hyphen', 'db-.example.test'],
    ['invalid character', 'db_name.example.test'],
    ['label longer than 63 characters', `${'a'.repeat(64)}.example.test`],
    ['hostname longer than 253 characters', `${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}`],
  ])('rejects a DNS hostname with an %s', (_description, hostname) => {
    expect(() => loadProductionDatabaseConfig(
      `postgresql://safe-user:safe-password@${hostname}/tower`
    )).toThrow(/valid PostgreSQL URL|must include PostgreSQL credentials, a database, and a DNS hostname/);
  });

  test.each([
    ['IPv4', '192.0.2.10'],
    ['IPv6', '[2001:db8::10]'],
  ])('rejects an %s literal instead of a DNS hostname', (_description, hostname) => {
    expect(() => loadProductionDatabaseConfig(
      `postgresql://safe-user:safe-password@${hostname}/tower`
    )).toThrow(/must include PostgreSQL credentials, a database, and a DNS hostname/);
  });

  test.each([
    ['malformed URL', 'postgresql://safe-user:password-marker@bad host/tower'],
    ['malformed encoded password', 'postgresql://safe-user:password-marker%ZZ@db.example.test/tower'],
    ['malformed encoded database name', 'postgresql://safe-user:password-marker@db.example.test/tower%ZZ'],
  ])('rejects a %s without exposing its input', (_description, databaseUrl) => {
    const error = captureConfigurationError(databaseUrl);
    expect(error.message).not.toContain(databaseUrl);
    expect(error.message).not.toContain('password-marker');
  });

  test('rejects unexpected URL query parameters', () => {
    expect(() => loadProductionDatabaseConfig(
      'postgresql://safe-user:safe-password@db.example.test/tower?application_name=tower'
    )).toThrow(/must not contain query parameters/);
  });

  test.each(['disable', 'prefer', 'verify-ca', 'no-verify'])('rejects sslmode=%s', (sslmode) => {
    expect(() => loadProductionDatabaseConfig(
      `postgresql://safe-user:safe-password@db.example.test/tower?sslmode=${sslmode}`
    )).toThrow(/unsupported or insecure sslmode/);
  });

  test('rejects conflicting duplicate sslmode values', () => {
    expect(() => loadProductionDatabaseConfig(
      'postgresql://safe-user:safe-password@db.example.test/tower?sslmode=require&sslmode=disable'
    )).toThrow(/unsupported or insecure sslmode/);
  });

  test('uses PostgreSQL default port 5432 when the URL omits a port', () => {
    expect(loadProductionDatabaseConfig(
      'postgresql://safe-user:safe-password@db.example.test/tower'
    ).port).toBe(5432);
  });

  test('preserves a valid explicit PostgreSQL port', () => {
    expect(loadProductionDatabaseConfig(
      'postgresql://safe-user:safe-password@db.example.test:6543/tower'
    ).port).toBe(6543);
  });

  test('sanitizes validation errors for URL parameters containing password text', () => {
    const databaseUrl = 'postgresql://safe-user:password-marker@db.example.test/tower?sslmode=disable';
    const error = captureConfigurationError(databaseUrl);
    expect(error.message).not.toContain(databaseUrl);
    expect(error.message).not.toContain('password-marker');
  });

  test('test mode ignores DATABASE_URL and adds the _test suffix to the configured database name', () => {
    const restore = setEnvironment({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgres://must-not-be-used.invalid/production',
      DB_NAME: 'tower_local',
      DB_HOST: '127.0.0.1',
      DB_PORT: '5432',
      DB_USER: 'week14_test_user',
      DB_PASSWORD: 'week14_test_password',
      HUB_API_KEY: 'week14-hub-test-value',
      JWT_SECRET: 'week14-jwt-test-value',
    });
    try {
      jest.doMock('dotenv', () => ({ config: jest.fn() }));
      jest.isolateModules(() => {
        const env = require('../../src/config/env');
        const config = require('../../src/config/database').test;
        expect(env.databaseUrl).toBeNull();
        expect(env.db.name).toBe('tower_local_test');
        expect(config.database).toBe('tower_local_test');
        expect(config.host).toBe('127.0.0.1');
      });
    } finally {
      restore();
    }
  });
});
