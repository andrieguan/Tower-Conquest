'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('QuestionSet', {
  question_set_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  owner_id: { type: DataTypes.INTEGER, allowNull: false },
  title: { type: DataTypes.STRING(160), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  cover_image_path: { type: DataTypes.STRING(255), allowNull: true },
}, {
  tableName: 'question_sets',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});
