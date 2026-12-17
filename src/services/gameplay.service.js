'use strict';

const crypto = require('node:crypto');
const { UniqueConstraintError } = require('sequelize');
const repository = require('../repositories/gameplay.repository');
const { sequelize } = require('../models');
const gameInfo = require('../config/game-info');
const { badRequest, forbidden, notFound, conflict } = require('../errors/app-error');

const WAITING = 'WAITING';
const RUNNING = 'RUNNING';
const CLOSED = 'CLOSED';
const QUESTION_TIME_LIMIT_SECONDS = 20;
const BASE_POINTS = 1000;

function serviceError(code, message, status = 409) {
  if (status === 400) return badRequest(code, message);
  if (status === 403) return forbidden(code, message);
  if (status === 404) return notFound(code, message);
  return conflict(code, message);
}

function pointsFor({ isCorrect, elapsedMs, basePoints = BASE_POINTS, limitSeconds = QUESTION_TIME_LIMIT_SECONDS }) {
  if (!isCorrect || elapsedMs > limitSeconds * 1000) return 0;
  const elapsed = Math.max(0, elapsedMs);
  return Math.max(0, Math.round(basePoints * (1 - elapsed / (2 * limitSeconds * 1000))));
}

function asPositiveInteger(value, code, label) {
  const validFormat = typeof value === 'number'
    ? Number.isSafeInteger(value)
    : typeof value === 'string' && /^[0-9]+$/.test(value);
  const number = Number(value);
  if (!validFormat || !Number.isSafeInteger(number) || number < 1) throw badRequest(code, `${label} must be a positive integer.`);
  return number;
}

function validateCode(code) {
  if (typeof code !== 'string' || !/^[0-9]{6}$/.test(code)) {
    throw badRequest('INVALID_SESSION_CODE', 'Session code must contain exactly six digits.');
  }
}

async function requireSession(code, options = {}) {
  validateCode(code);
  const session = await repository.findSession(code, options);
  if (!session) throw notFound('SESSION_NOT_FOUND', 'Game session was not found.');
  return session;
}

function requireHost(session, userId) {
  if (session.host_id !== Number(userId)) throw forbidden('NOT_SESSION_OWNER', 'Only the session host may do that.');
}

async function requirePlayerOrHost(session, userId, transaction) {
  if (session.host_id === Number(userId)) return null;
  const player = await repository.findPlayer(session.game_id, userId, { transaction });
  if (!player) throw forbidden('NOT_SESSION_MEMBER', 'Join the session before using this game endpoint.');
  return player;
}

async function createSession(data, user) {
  if (!data || typeof data.game_name !== 'string' || !data.game_name.trim() || data.game_name.trim().length > 255) {
    throw badRequest('INVALID_GAME_NAME', 'game_name is required and must be at most 255 characters.');
  }
  const questionSetId = asPositiveInteger(data.question_set_id, 'INVALID_QUESTION_SET_ID', 'question_set_id');
  const ownerId = Number(user.user_id);

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const sessionCode = String(crypto.randomInt(100000, 1000000));
    try {
      return await sequelize.transaction(async (transaction) => {
        const set = await repository.findSet(questionSetId, { transaction, lock: transaction.LOCK.UPDATE });
        if (!set) throw notFound('QUESTION_SET_NOT_FOUND', 'Question set was not found.');
        if (set.owner_id !== ownerId) throw forbidden('NOT_QUESTION_SET_OWNER', 'Only the question-set owner may use it for a game.');
        if (!(await repository.countQuestions(questionSetId, { transaction }))) {
          throw conflict('EMPTY_QUESTION_SET', 'Add at least one question before creating a game.');
        }
        return repository.createSession({
          session_code: sessionCode,
          game_name: data.game_name.trim(),
          status: WAITING,
          host_id: ownerId,
          question_set_id: questionSetId,
          current_position: 0,
        }, { transaction });
      });
    } catch (error) {
      const codeCollision = error instanceof UniqueConstraintError
        && (error.fields?.session_code || error.errors?.some((item) => item.path === 'session_code'));
      if (!codeCollision || attempt === 4) throw error;
    }
  }
  throw conflict('SESSION_CODE_UNAVAILABLE', 'Could not allocate a unique session code.');
}

async function getSession(code, userId) {
  const session = await requireSession(code);
  await requirePlayerOrHost(session, userId);
  const players = await repository.listPlayers(session.game_id);
  return {
    game_id: session.game_id,
    session_code: session.session_code,
    game_name: session.game_name,
    status: session.status,
    host_id: session.host_id,
    question_set_id: session.question_set_id,
    current_position: session.current_position,
    started_at: session.started_at,
    ended_at: session.ended_at,
    players: players.map((player) => ({
      player_id: player.player_id,
      user_id: player.user_id,
      nickname: player.nickname,
      score: player.score,
      completed: player.completed,
    })),
  };
}

async function joinSession(code, user) {
  validateCode(code);
  try {
    return await sequelize.transaction(async (transaction) => {
      const session = await requireSession(code, { transaction, lock: transaction.LOCK.UPDATE });
      if (session.status !== WAITING) throw conflict('SESSION_NOT_JOINABLE', 'Players can only join a waiting game.');
      const existing = await repository.findPlayer(session.game_id, user.user_id, { transaction });
      if (existing) return { player: existing, created: false };
      const playerCount = await repository.countPlayers(session.game_id, { transaction });
      if (playerCount >= gameInfo.max_players) {
        throw conflict('SESSION_FULL', `This session has reached its ${gameInfo.max_players}-player limit.`);
      }
      const player = await repository.createPlayer({
        game_id: session.game_id,
        user_id: user.user_id,
        nickname: user.full_name || user.school_id,
        score: 0,
        completed: false,
      }, { transaction });
      return { player, created: true };
    });
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      const session = await requireSession(code);
      const joined = await repository.findPlayer(session.game_id, user.user_id);
      if (joined) return { player: joined, created: false };
    }
    throw error;
  }
}

async function patchSession(code, userId, data) {
  if (!data || (Object.hasOwn(data, 'status') === Object.hasOwn(data, 'current_position'))) {
    throw badRequest('INVALID_SESSION_UPDATE', 'Provide exactly one of status or current_position.');
  }
  if (Object.keys(data).some((key) => !['status', 'current_position'].includes(key))) {
    throw badRequest('INVALID_SESSION_UPDATE', 'Only status or current_position may be changed.');
  }
  return sequelize.transaction(async (transaction) => {
    const session = await requireSession(code, { transaction, lock: transaction.LOCK.UPDATE });
    requireHost(session, userId);

    if (Object.hasOwn(data, 'status')) {
      if (data.status === RUNNING) {
        if (session.status !== WAITING) throw conflict('INVALID_STATUS_TRANSITION', 'Only a waiting game can start.');
        const playerCount = await repository.countPlayers(session.game_id, { transaction });
        if (playerCount < gameInfo.min_players) throw conflict('NOT_ENOUGH_PLAYERS', `At least ${gameInfo.min_players} player(s) must join first.`);
        const questionCount = await repository.countQuestions(session.question_set_id, { transaction });
        if (!questionCount) throw conflict('EMPTY_QUESTION_SET', 'The game has no questions.');
        const startedAt = new Date();
        return repository.updateSession(session, {
          status: RUNNING,
          current_position: 1,
          started_at: startedAt,
          question_started_at: startedAt,
        }, { transaction });
      }
      if (data.status === CLOSED) {
        if (session.status !== RUNNING) throw conflict('INVALID_STATUS_TRANSITION', 'Only a running game can be closed.');
        const questionCount = await repository.countQuestions(session.question_set_id, { transaction });
        const endedAt = new Date();
        await repository.updateSession(session, { status: CLOSED, ended_at: endedAt }, { transaction });
        await repository.completePlayers(session.game_id, questionCount, { transaction });
        return session;
      }
      throw badRequest('INVALID_GAME_STATUS', 'status must be RUNNING or CLOSED.');
    }

    const nextPosition = asPositiveInteger(data.current_position, 'INVALID_POSITION', 'current_position');
    if (session.status !== RUNNING) throw conflict('GAME_NOT_RUNNING', 'Questions can only advance during a running game.');
    const questionCount = await repository.countQuestions(session.question_set_id, { transaction });
    if (nextPosition > questionCount) throw conflict('NO_MORE_QUESTIONS', 'The game has no more questions.');
    if (nextPosition !== session.current_position + 1) throw conflict('NOT_NEXT_QUESTION', 'Only the next question position may be selected.');
    return repository.updateSession(session, {
      current_position: nextPosition,
      question_started_at: new Date(),
    }, { transaction });
  });
}

async function getCurrentQuestion(code, userId) {
  const session = await requireSession(code);
  await requirePlayerOrHost(session, userId);
  if (session.status !== RUNNING) throw conflict('GAME_NOT_RUNNING', 'The game has not started or is already closed.');
  const question = await repository.getQuestionAt(session.question_set_id, session.current_position);
  if (!question) throw notFound('QUESTION_NOT_FOUND', 'The current question was not found.');
  const total = await repository.countQuestions(session.question_set_id);
  return {
    session_code: session.session_code,
    current_position: session.current_position,
    total_questions: total,
    question: {
      question_id: question.question_id,
      question_text: question.question_text,
      choices: (question.answerChoices || []).map(({ choice_id, choice_text, position }) => ({ choice_id, choice_text, position })),
    },
  };
}

async function submitAnswer(code, userId, data) {
  validateCode(code);
  if (!data || Object.keys(data).some((key) => !['question_id', 'choice_id'].includes(key))) {
    throw badRequest('INVALID_ANSWER', 'Submit only question_id and choice_id; scoring is server controlled.');
  }
  const questionId = asPositiveInteger(data.question_id, 'INVALID_QUESTION_ID', 'question_id');
  const choiceId = asPositiveInteger(data.choice_id, 'INVALID_CHOICE_ID', 'choice_id');

  return sequelize.transaction(async (transaction) => {
    const session = await requireSession(code, { transaction, lock: transaction.LOCK.UPDATE });
    if (session.status !== RUNNING) throw conflict('GAME_NOT_RUNNING', 'Answers are accepted only while the game is running.');
    const player = await repository.findPlayer(session.game_id, userId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!player) throw forbidden('PLAYER_NOT_SEATED', 'Join this game before submitting an answer.');
    const question = await repository.getQuestionAt(session.question_set_id, session.current_position, { transaction });
    if (!question || question.question_id !== questionId) throw conflict('QUESTION_NOT_CURRENT', 'That question is not the current game question.');
    if (!session.question_started_at) throw conflict('QUESTION_TIMER_NOT_STARTED', 'The current question timer has not started.');
    const choice = await repository.findChoice(questionId, choiceId, { transaction });
    if (!choice) throw badRequest('CHOICE_NOT_IN_QUESTION', 'The selected choice does not belong to this question.');
    if (await repository.findPlayerAnswer(player.player_id, questionId, { transaction })) {
      throw conflict('ALREADY_ANSWERED', 'A player may answer a question only once.');
    }

    const answeredAt = new Date();
    const elapsedMs = Math.max(0, answeredAt.getTime() - new Date(session.question_started_at).getTime());
    const points = pointsFor({ isCorrect: choice.is_correct, elapsedMs });
    await repository.createAnswer({
      game_id: session.game_id,
      player_id: player.player_id,
      question_id: questionId,
      choice_id: choiceId,
      elapsed_ms: elapsedMs,
      is_correct: choice.is_correct,
      points_awarded: points,
      answered_at: answeredAt,
    }, { transaction });
    await repository.addScore(player, points, { transaction });
    return {
      question_id: questionId,
      elapsed_ms: elapsedMs,
      points_awarded: points,
      score: Number(player.score) + points,
    };
  });
}

function rankPlayers(players) {
  const sorted = [...players].sort((a, b) => b.score - a.score || a.nickname.localeCompare(b.nickname));
  let rank = 0;
  let seen = 0;
  let previousScore = null;
  return sorted.map((player) => {
    if (player.completed) {
      seen += 1;
      if (player.score !== previousScore) rank = seen;
      previousScore = player.score;
    }
    return { ...player, rank: player.completed ? rank : null };
  });
}

async function getLeaderboard(code, userId, limitValue = 10) {
  const session = await requireSession(code);
  await requirePlayerOrHost(session, userId);
  const limit = limitValue === undefined ? 10 : Number(limitValue);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw badRequest('INVALID_LIMIT', 'limit must be from 1 to 50.');
  const [rows, totalQuestions] = await Promise.all([
    repository.listPlayers(session.game_id),
    repository.countQuestions(session.question_set_id),
  ]);
  const counts = await repository.answerCounts(rows.map((player) => player.player_id));
  const players = rows.map((player) => ({
    school_id: player.user?.school_id || '',
    nickname: player.nickname,
    score: Number(player.score),
    completed: session.status === CLOSED
      ? Boolean(player.completed)
      : (counts.get(player.player_id) || 0) >= totalQuestions,
  }));
  return {
    session_code: session.session_code,
    status: session.status,
    total_questions: totalQuestions,
    players: rankPlayers(players).slice(0, limit),
  };
}

module.exports = {
  WAITING,
  RUNNING,
  CLOSED,
  QUESTION_TIME_LIMIT_SECONDS,
  BASE_POINTS,
  pointsFor,
  createSession,
  getSession,
  joinSession,
  patchSession,
  getCurrentQuestion,
  submitAnswer,
  getLeaderboard,
  rankPlayers,
};
