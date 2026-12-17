'use strict';

const {
  QuestionSet,
  Question,
  QuestionChoice,
  GameSession,
  Player,
  PlayerAnswer,
  User,
} = require('../models');

function findSet(id, options = {}) {
  return QuestionSet.findByPk(id, options);
}

function countQuestions(setId, options = {}) {
  return Question.count({ where: { question_set_id: setId }, ...options });
}

function createSession(data, options = {}) { return GameSession.create(data, options); }

function findSession(code, options = {}) {
  return GameSession.findOne({ where: { session_code: code }, ...options });
}

function updateSession(session, data, options = {}) { return session.update(data, options); }

function findPlayer(gameId, userId, options = {}) {
  return Player.findOne({ where: { game_id: gameId, user_id: userId }, ...options });
}

function createPlayer(data, options = {}) { return Player.create(data, options); }

function countPlayers(gameId, options = {}) { return Player.count({ where: { game_id: gameId }, ...options }); }

function getQuestionAt(setId, position, options = {}) {
  return Question.findOne({
    where: { question_set_id: setId, position },
    attributes: ['question_id', 'question_set_id', 'position', 'question_text'],
    include: [{
      model: QuestionChoice,
      as: 'answerChoices',
      attributes: ['choice_id', 'choice_text', 'position'],
      separate: true,
      order: [['position', 'ASC'], ['choice_id', 'ASC']],
    }],
    ...options,
  });
}

function findChoice(questionId, choiceId, options = {}) {
  return QuestionChoice.findOne({ where: { question_id: questionId, choice_id: choiceId }, ...options });
}

function findPlayerAnswer(playerId, questionId, options = {}) {
  return PlayerAnswer.findOne({ where: { player_id: playerId, question_id: questionId }, ...options });
}

function createAnswer(data, options = {}) { return PlayerAnswer.create(data, options); }

function addScore(player, points, options = {}) {
  return player.increment('score', { by: points, ...options });
}

function listPlayers(gameId, options = {}) {
  return Player.findAll({
    where: { game_id: gameId },
    include: [{ model: User, as: 'user', attributes: ['school_id', 'full_name'] }],
    order: [['score', 'DESC'], ['player_id', 'ASC']],
    ...options,
  });
}

async function answerCounts(playerIds, options = {}) {
  if (!playerIds.length) return new Map();
  const rows = await PlayerAnswer.findAll({
    attributes: ['player_id', [PlayerAnswer.sequelize.fn('COUNT', PlayerAnswer.sequelize.col('answer_id')), 'total']],
    where: { player_id: playerIds },
    group: ['player_id'],
    raw: true,
    ...options,
  });
  return new Map(rows.map((row) => [Number(row.player_id), Number(row.total)]));
}

async function completePlayers(gameId, totalQuestions, options = {}) {
  const players = await Player.findAll({ where: { game_id: gameId }, ...options });
  const counts = await answerCounts(players.map((player) => player.player_id), options);
  await Promise.all(players.map((player) => player.update({
    completed: (counts.get(player.player_id) || 0) >= totalQuestions,
  }, options)));
}

module.exports = {
  findSet,
  countQuestions,
  createSession,
  findSession,
  updateSession,
  findPlayer,
  createPlayer,
  countPlayers,
  getQuestionAt,
  findChoice,
  findPlayerAnswer,
  createAnswer,
  addScore,
  listPlayers,
  answerCounts,
  completePlayers,
};
