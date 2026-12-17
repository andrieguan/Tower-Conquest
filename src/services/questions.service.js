
'use strict';

const questionsRepository = require('../repositories/questions.repository');
const { badRequest } = require('../errors/app-error');

async function listQuestions(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 10 : Number(query.limit);
  const search = query.q ? String(query.q).trim() : '';
  const sort = query.sort || 'question_id';
  const order = String(query.order || 'ASC').toUpperCase();

  if (!Number.isInteger(page) || page < 1) {
    throw badRequest('INVALID_PAGE', 'Page must be a positive integer.');
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw badRequest('INVALID_LIMIT', 'Limit must be between 1 and 100.');
  }

  if (!questionsRepository.ALLOWED_SORTS.includes(sort)) {
    throw badRequest('INVALID_SORT', 'Invalid question sort field.');
  }

  if (!['ASC', 'DESC'].includes(order)) {
    throw badRequest('INVALID_ORDER', 'Order must be ASC or DESC.');
  }

  const result = await questionsRepository.findAll({
    page,
    limit,
    search,
    sort,
    order,
  });

  return {
    data: result.rows,
    meta: {
      page,
      limit,
      total: result.count,
      pages: Math.ceil(result.count / limit),
    },
  };
}

module.exports = {
  listQuestions,
};
