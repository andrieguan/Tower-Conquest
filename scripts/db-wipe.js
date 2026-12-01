
const { sequelize } = require('../src/models');
const env = require('../src/config/env');

async function main() {
  // Prevent database wiping in production.
  if (env.nodeEnv === 'production') {
    throw new Error('db:reset is for development and testing only.');
  }

  await sequelize.query('DROP SCHEMA public CASCADE');
  await sequelize.query('CREATE SCHEMA public');

  console.log(`Database ${env.db.name} is empty.`);

  await sequelize.close();
}

main().catch(async (error) => {
  console.error('DB WIPE FAILED:', error.message);
  await sequelize.close();
  process.exit(1);
});
