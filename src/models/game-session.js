'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('GameSession', {
  game_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  session_code: { type: DataTypes.STRING(6), allowNull: false, unique: true },
  game_name: { type: DataTypes.STRING, allowNull: false },
  status: { type: DataTypes.STRING, allowNull: false },
  host_id: { type: DataTypes.INTEGER, allowNull: true },
  question_set_id: { type: DataTypes.INTEGER, allowNull: true },
  current_position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  question_started_at: { type: DataTypes.DATE, allowNull: true },
  started_at: { type: DataTypes.DATE, allowNull: true },
  ended_at: { type: DataTypes.DATE, allowNull: true },
}, {
  tableName: 'game_sessions',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});
