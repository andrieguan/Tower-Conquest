
'use strict';

const { execSync } = require('child_process');

// Explicitly activate the test environment before loading env.js.
process.env.NODE_ENV = 'test';

const env = require('../../src/config/env');
module.exports = async () => {
  // Confirm that the test environment is active.
  if (env.nodeEnv !== 'test') {
    throw new Error('Jest setup must use NODE_ENV=test.');
  }

  // Confirm that the database name is dedicated to testing.
  if (!env.db.name.endsWith('_test')) {
    throw new Error('Refusing to prepare a database without the _test suffix.');
  }

  // Run commands using the test environment.
  const run = (command) => {
    execSync(command, {
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'test',
      },
    });
  };

  // Create the test database if it does not exist.
  try {
    const output = execSync('npx sequelize-cli db:create', {
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_ENV: 'test',
      },
    });

    console.log(output);
  } catch (error) {
    const errorOutput = [
      error.stderr?.toString() || '',
      error.stdout?.toString() || '',
      error.message || '',
    ].join(' ');

    // Ignore only the existing-database error.
    if (!/already exists/i.test(errorOutput)) {
      throw error;
    }

    console.log('Test database already exists. Continuing...');
  }

  // Rebuild the dedicated test database.
  run('node scripts/db-wipe.js');
  run('npx sequelize-cli db:migrate');
  run('npx sequelize-cli db:seed:all');

  console.log(`Test database ${env.db.name} is ready.`);
};
