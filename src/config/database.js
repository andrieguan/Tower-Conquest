
'use strict';

// Database settings for the API and sequelize-cli.
const env = require('./env');
const net = require('node:net');

const settings = {
  dialect: 'postgres',
  logging: false,
  seederStorage: 'sequelize',
  pool: { max: 10, min: 0, idle: 10000 },
};

function isValidDnsHostname(hostname) {
  if (typeof hostname !== 'string' || hostname.length > 253) return false;
  const labels = hostname.split('.');
  return labels.every((label) => label.length >= 1
    && label.length <= 63
    && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label));
}

function productionConnection(urlValue) {
  let url;
  try {
    url = new URL(urlValue);
  } catch {
    throw new Error('Production DATABASE_URL must be a valid PostgreSQL URL with a DNS hostname.');
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  const database = decodeURIComponent(url.pathname.slice(1));
  if (!['postgres:', 'postgresql:'].includes(url.protocol)
    || !hostname
    || net.isIP(hostname)
    || !isValidDnsHostname(hostname)
    || !url.username
    || !url.password
    || !database
    || url.hash) {
    throw new Error('Production DATABASE_URL must include PostgreSQL credentials, a database, and a DNS hostname.');
  }

  const queryParameters = [...url.searchParams.entries()];
  const sslModes = queryParameters
    .filter(([key]) => key.toLowerCase() === 'sslmode')
    .map(([, value]) => value);
  if (sslModes.length > 1 || (sslModes.length === 1 && !['require', 'verify-full'].includes(sslModes[0].toLowerCase()))) {
    throw new Error('Production DATABASE_URL has an unsupported or insecure sslmode; use the configured strict TLS verification.');
  }
  const unsupportedParameters = queryParameters.filter(([key]) => key.toLowerCase() !== 'sslmode');
  if (unsupportedParameters.length) {
    throw new Error('Production DATABASE_URL must not contain query parameters that can override strict TLS configuration.');
  }

  const port = url.port ? Number(url.port) : 5432;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Production DATABASE_URL contains an invalid PostgreSQL port.');
  }

  return {
    username: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database,
    host: hostname,
    port,
    dialectOptions: {
      ssl: { rejectUnauthorized: true },
    },
  };
}

if (env.nodeEnv === 'production') {
  if (!env.databaseUrl) {
    throw new Error('Production requires DATABASE_URL to be configured with the external PostgreSQL endpoint.');
  }
  if (!env.dbSsl) {
    throw new Error('Production requires DB_SSL=true; refusing an unverified or plaintext database connection.');
  }
  Object.assign(settings, productionConnection(env.databaseUrl));
} else if (env.databaseUrl) {
  // Preserve the existing non-production DATABASE_URL behavior.
  settings.use_env_variable = 'DATABASE_URL';

  if (env.dbSsl) {
    settings.dialectOptions = {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    };
  }
} else {
  // Use separate settings for local development and tests.
  Object.assign(settings, {
    username: env.db.user,
    password: env.db.password,
    database: env.db.name,
    host: env.db.host,
    port: env.db.port,
  });
}

module.exports = {
  development: settings,
  test: settings,
  production: settings,
};
