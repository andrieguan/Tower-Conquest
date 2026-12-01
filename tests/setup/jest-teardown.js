
'use strict';

// Close the Sequelize connection after all tests finish.
const { sequelize } = require('../../src/models');

afterAll(async () => {
  await sequelize.close();
});
