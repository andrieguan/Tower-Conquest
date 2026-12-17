
module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Question',
    {
      question_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },

      question_set_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },

      position: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },

      question_text: {
        type: DataTypes.TEXT,
        allowNull: false,
      },

      choices: {
        type: DataTypes.JSONB,
        allowNull: false,
      },

      correct_answer_index: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
    },
    {
      tableName: 'questions',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );
