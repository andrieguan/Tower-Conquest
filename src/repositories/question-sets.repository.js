'use strict';

const { QuestionSet, Question, QuestionChoice, GameSession } = require('../models');

function questionIncludes() {
  return [{
    model: Question,
    as: 'questions',
    attributes: ['question_id', 'question_set_id', 'position', 'question_text', 'choices', 'created_at', 'updated_at'],
    separate: true,
    order: [['position', 'ASC'], ['question_id', 'ASC']],
    include: [{
      model: QuestionChoice,
      as: 'answerChoices',
      attributes: ['choice_id', 'choice_text', 'position'],
      separate: true,
      order: [['position', 'ASC']],
    }],
  }];
}

async function findAllOwned(ownerId, { page, limit, search, sort, order }) {
  const where = { owner_id: ownerId };
  if (search) {
    const { Op } = require('sequelize');
    where.title = { [Op.iLike]: `%${search}%` };
  }
  const [rows, count] = await Promise.all([
    QuestionSet.findAll({
      where,
      order: [[sort, order]],
      limit,
      offset: (page - 1) * limit,
    }),
    QuestionSet.count({ where }),
  ]);
  return { rows, count };
}

function findById(id, options = {}) {
  const { includeQuestions, ...queryOptions } = options;
  return QuestionSet.findByPk(id, {
    ...queryOptions,
    include: includeQuestions ? questionIncludes() : undefined,
  });
}

function findQuestionById(id, options = {}) {
  const { includeSet = true, ...queryOptions } = options;
  return Question.findByPk(id, {
    ...queryOptions,
    include: includeSet ? [{ model: QuestionSet, as: 'set' }] : undefined,
  });
}

async function findQuestions(setId, options = {}) {
  const { page, limit, search = '', sort = 'position', order = 'ASC', ...queryOptions } = options;
  const where = { question_set_id: setId };
  if (search) {
    const { Op } = require('sequelize');
    where.question_text = { [Op.iLike]: `%${search}%` };
  }
  const [rows, count] = await Promise.all([
    Question.findAll({
      where,
    attributes: ['question_id', 'question_set_id', 'position', 'question_text', 'choices', 'created_at', 'updated_at'],
    include: [{
      model: QuestionChoice,
      as: 'answerChoices',
      attributes: ['choice_id', 'choice_text', 'position'],
      separate: true,
      order: [['position', 'ASC']],
    }],
      order: [[sort, order], ['question_id', order]],
      ...(page && limit ? { limit, offset: (page - 1) * limit } : {}),
      ...queryOptions,
    }),
    Question.count({ where, transaction: queryOptions.transaction }),
  ]);
  return { rows, count };
}

function findChoices(questionId, options = {}) {
  return QuestionChoice.findAll({
    where: { question_id: questionId },
    order: [['position', 'ASC'], ['choice_id', 'ASC']],
    ...options,
  });
}

function countGames(setId, options = {}) {
  return GameSession.count({ where: { question_set_id: setId }, ...options });
}

function countQuestions(setId, options = {}) {
  return Question.count({ where: { question_set_id: setId }, ...options });
}

function createSet(data, options) { return QuestionSet.create(data, options); }
function updateSet(set, data, options) { return set.update(data, options); }
function deleteSet(set, options) { return set.destroy(options); }
function createQuestion(data, options) { return Question.create(data, options); }
function updateQuestion(question, data, options) { return question.update(data, options); }
function deleteQuestion(question, options) { return question.destroy(options); }
function createChoices(rows, options) { return QuestionChoice.bulkCreate(rows, options); }
function deleteChoices(questionId, options) {
  return QuestionChoice.destroy({ where: { question_id: questionId }, ...options });
}

module.exports = {
  findAllOwned,
  findById,
  findQuestionById,
  findQuestions,
  findChoices,
  countGames,
  countQuestions,
  createSet,
  updateSet,
  deleteSet,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  createChoices,
  deleteChoices,
};
