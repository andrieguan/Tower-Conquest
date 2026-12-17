
'use strict';

const { Sequelize, DataTypes } = require('sequelize');
const env = require('../config/env');
const dbConfig = require('../config/database')[env.nodeEnv];

// Use DATABASE_URL when provided; otherwise use DB_* settings.
const sequelize = env.databaseUrl
  ? new Sequelize(env.databaseUrl, dbConfig)
  : new Sequelize(
      dbConfig.database,
      dbConfig.username,
      dbConfig.password,
      dbConfig
    );

const User = require('./user')(sequelize, DataTypes);
const Question = require('./question')(sequelize, DataTypes);
const QuestionSet = require('./question-set')(sequelize, DataTypes);
const QuestionChoice = require('./question-choice')(sequelize, DataTypes);
const GameSession = require('./game-session')(sequelize, DataTypes);
const Player = require('./player')(sequelize, DataTypes);
const PlayerAnswer = require('./player-answer')(sequelize, DataTypes);

QuestionSet.hasMany(Question, { foreignKey: 'question_set_id', as: 'questions' });
Question.belongsTo(QuestionSet, { foreignKey: 'question_set_id', as: 'set' });
Question.hasMany(QuestionChoice, { foreignKey: 'question_id', as: 'answerChoices' });
QuestionChoice.belongsTo(Question, { foreignKey: 'question_id', as: 'question' });
QuestionSet.hasMany(GameSession, { foreignKey: 'question_set_id', as: 'games' });
GameSession.belongsTo(QuestionSet, { foreignKey: 'question_set_id', as: 'questionSet' });
GameSession.belongsTo(User, { foreignKey: 'host_id', as: 'host' });
GameSession.hasMany(Player, { foreignKey: 'game_id', as: 'players' });
Player.belongsTo(GameSession, { foreignKey: 'game_id', as: 'game' });
Player.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
GameSession.hasMany(PlayerAnswer, { foreignKey: 'game_id', as: 'answers' });
Player.hasMany(PlayerAnswer, { foreignKey: 'player_id', as: 'answers' });
Question.hasMany(PlayerAnswer, { foreignKey: 'question_id', as: 'answers' });
QuestionChoice.hasMany(PlayerAnswer, { foreignKey: 'choice_id', as: 'submittedAnswers' });

module.exports = {
  sequelize,
  Sequelize,
  DataTypes,
  User,
  Question,
  QuestionSet,
  QuestionChoice,
  GameSession,
  Player,
  PlayerAnswer,
};
