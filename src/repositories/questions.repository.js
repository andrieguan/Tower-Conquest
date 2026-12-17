'use strict';

const { Question } = require('../models');

const ALLOWED_SORTS = [
  'question_id',
  'question_text',
  'created_at',
];

async function findAll({ page, limit, search, sort, order }) {
  const where = {};

  if (search) {
    const { Op } = require('sequelize');

    where.question_text = {
      [Op.iLike]: `%${search}%`,
    };
  }

  const result = await Question.findAndCountAll({
    where,
    attributes: [
      'question_id',
      'question_text',
      'choices',
      'created_at',
      'updated_at',
    ],
    order: [[sort, order]],
    limit,
    offset: (page - 1) * limit,
  });

  return result;
}

module.exports = {
  findAll,
  ALLOWED_SORTS,
};