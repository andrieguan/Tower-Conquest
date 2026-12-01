
// ONE Sequelize instance (one connection pool) for the whole API.
// Every other file imports it from here - nobody opens a second one.
const { Sequelize, DataTypes } = require('sequelize');
const env = require('../config/env');
const dbConfig = require('../config/database')[env.nodeEnv];

const sequelize = new Sequelize(
  dbConfig.database,
  dbConfig.username,
  dbConfig.password,
  dbConfig
);

// Register the User model.
const User = require('./user')(sequelize, DataTypes);

// Export the Sequelize instance and registered models.
module.exports = {
  sequelize,
  Sequelize,
  DataTypes,
  User,
};
