'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('PlayerAnswer', {
  answer_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  game_id: { type: DataTypes.INTEGER, allowNull: false },
  player_id: { type: DataTypes.INTEGER, allowNull: false },
  question_id: { type: DataTypes.INTEGER, allowNull: false },
  choice_id: { type: DataTypes.INTEGER, allowNull: false },
  elapsed_ms: { type: DataTypes.INTEGER, allowNull: false },
  is_correct: { type: DataTypes.BOOLEAN, allowNull: false },
  points_awarded: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  answered_at: { type: DataTypes.DATE, allowNull: false },
}, {
  tableName: 'player_answers',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});
