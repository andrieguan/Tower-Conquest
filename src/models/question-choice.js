'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('QuestionChoice', {
  choice_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  question_id: { type: DataTypes.INTEGER, allowNull: false },
  choice_text: { type: DataTypes.TEXT, allowNull: false },
  position: { type: DataTypes.INTEGER, allowNull: false },
  is_correct: { type: DataTypes.BOOLEAN, allowNull: false },
}, {
  tableName: 'question_choices',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});
