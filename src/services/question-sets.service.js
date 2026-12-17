'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const repository = require('../repositories/question-sets.repository');
const { sequelize } = require('../models');
const { isPng, isJpeg } = require('../utils/image-validation');
const { badRequest, forbidden, notFound, conflict } = require('../errors/app-error');

const COVER_DIRECTORY = path.resolve(__dirname, '../../uploads/covers');
const ALLOWED_SORTS = ['question_set_id', 'title', 'created_at'];
const QUESTION_SORTS = ['question_id', 'question_text', 'position', 'created_at'];
const COVER_LIMIT_BYTES = 1024 * 1024;

function positiveId(value, label = 'ID') {
  const validFormat = typeof value === 'number'
    ? Number.isSafeInteger(value)
    : typeof value === 'string' && /^[0-9]+$/.test(value);
  const id = Number(value);
  if (!validFormat || !Number.isSafeInteger(id) || id < 1) throw badRequest('INVALID_ID', `${label} must be a positive integer.`);
  return id;
}

function normalizeList(query = {}, allowedSorts = ALLOWED_SORTS) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 10 : Number(query.limit);
  const sort = query.sort || 'question_set_id';
  const order = String(query.order || 'ASC').toUpperCase();
  const search = query.q === undefined ? '' : String(query.q).trim();
  if (!Number.isInteger(page) || page < 1) throw badRequest('INVALID_PAGE', 'Page must be a positive integer.');
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw badRequest('INVALID_LIMIT', 'Limit must be between 1 and 100.');
  if (!allowedSorts.includes(sort)) throw badRequest('INVALID_SORT', 'Invalid sort field.');
  if (!['ASC', 'DESC'].includes(order)) throw badRequest('INVALID_ORDER', 'Order must be ASC or DESC.');
  return { page, limit, sort, order, search };
}

function validateQuestion(data, partial = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw badRequest('INVALID_QUESTION', 'Question data must be an object.');
  }
  const out = {};
  if (!partial || Object.hasOwn(data, 'question_text')) {
    if (typeof data.question_text !== 'string' || !data.question_text.trim()) {
      throw badRequest('INVALID_QUESTION', 'Question text is required.');
    }
    out.question_text = data.question_text.trim();
  }

  const hasChoices = Object.hasOwn(data, 'choices');
  const hasCorrect = Object.hasOwn(data, 'correct_answer_index');
  if (!partial || hasChoices || hasCorrect) {
    if (hasChoices !== hasCorrect) {
      throw badRequest('INVALID_QUESTION', 'choices and correct_answer_index must be supplied together.');
    }
    if (!Array.isArray(data.choices) || data.choices.length < 2
      || data.choices.some((choice) => typeof choice !== 'string' || !choice.trim())) {
      throw badRequest('INVALID_CHOICES', 'At least two non-empty answer choices are required.');
    }
    const correctFormat = typeof data.correct_answer_index === 'number'
      ? Number.isSafeInteger(data.correct_answer_index)
      : typeof data.correct_answer_index === 'string' && /^[0-9]+$/.test(data.correct_answer_index);
    const correct = Number(data.correct_answer_index);
    if (!correctFormat || !Number.isSafeInteger(correct) || correct < 0 || correct >= data.choices.length) {
      throw badRequest('INVALID_CORRECT_ANSWER', 'correct_answer_index must identify exactly one choice.');
    }
    out.choices = data.choices.map((choice) => choice.trim());
    out.correct_answer_index = correct;
  }
  return out;
}

function validateSetData(data, partial = false) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw badRequest('INVALID_QUESTION_SET', 'Question-set data must be an object.');
  }
  const out = {};
  if (!partial || Object.hasOwn(data, 'title')) {
    if (typeof data.title !== 'string' || !data.title.trim() || data.title.trim().length > 160) {
      throw badRequest('INVALID_QUESTION_SET', 'title is required and must be at most 160 characters.');
    }
    out.title = data.title.trim();
  }
  if (Object.hasOwn(data, 'description')) {
    if (data.description !== null && typeof data.description !== 'string') {
      throw badRequest('INVALID_QUESTION_SET', 'description must be text or null.');
    }
    out.description = data.description === null ? null : data.description.trim();
  }
  return out;
}

function serializeQuestion(question) {
  return {
    question_id: question.question_id,
    question_set_id: question.question_set_id,
    position: question.position,
    question_text: question.question_text,
    choices: question.choices,
    created_at: question.created_at,
    updated_at: question.updated_at,
  };
}

function serializeSet(set, includeQuestions = false) {
  const value = {
    question_set_id: set.question_set_id,
    owner_id: set.owner_id,
    title: set.title,
    description: set.description,
    cover_image_path: set.cover_image_path,
    created_at: set.created_at,
    updated_at: set.updated_at,
  };
  if (includeQuestions) value.questions = (set.questions || []).map(serializeQuestion);
  return value;
}

async function ownedSet(id, ownerId, options = {}) {
  const set = await repository.findById(positiveId(id, 'Question set ID'), options);
  if (!set) throw notFound('QUESTION_SET_NOT_FOUND', 'Question set was not found.');
  if (set.owner_id !== Number(ownerId)) throw forbidden('NOT_QUESTION_SET_OWNER', 'Only the question-set owner may manage it.');
  return set;
}

async function ensureEditable(setId, transaction) {
  if (await repository.countGames(setId, { transaction })) {
    throw conflict('QUESTION_SET_IN_USE', 'A question set used by a game is frozen.');
  }
}

async function listSets(ownerId, query) {
  const params = normalizeList(query);
  const result = await repository.findAllOwned(ownerId, params);
  return {
    data: result.rows.map((set) => serializeSet(set)),
    meta: { page: params.page, limit: params.limit, total: result.count, pages: Math.ceil(result.count / params.limit) },
  };
}

async function createSet(ownerId, data) {
  const valid = validateSetData(data);
  const set = await sequelize.transaction((transaction) => repository.createSet({ ...valid, owner_id: ownerId }, { transaction }));
  return serializeSet(set);
}

async function getSet(id, ownerId, includeQuestions = false) {
  const set = await ownedSet(id, ownerId, { includeQuestions });
  return serializeSet(set, includeQuestions);
}

async function updateSet(id, ownerId, data) {
  const valid = validateSetData(data, true);
  if (!Object.keys(valid).length) throw badRequest('EMPTY_UPDATE', 'Provide at least one question-set field to update.');
  const set = await sequelize.transaction(async (transaction) => {
    const current = await ownedSet(id, ownerId, { transaction, lock: transaction.LOCK.UPDATE });
    await ensureEditable(current.question_set_id, transaction);
    return repository.updateSet(current, valid, { transaction });
  });
  return serializeSet(set);
}

async function deleteSet(id, ownerId) {
  await sequelize.transaction(async (transaction) => {
    const set = await ownedSet(id, ownerId, { transaction, lock: transaction.LOCK.UPDATE });
    await ensureEditable(set.question_set_id, transaction);
    await repository.deleteSet(set, { transaction });
  });
  return { message: 'Question set deleted.' };
}

async function listQuestions(setId, ownerId, query = {}) {
  const set = await ownedSet(setId, ownerId);
  const params = normalizeList({ ...query, sort: query.sort || 'position' }, QUESTION_SORTS);
  const result = await repository.findQuestions(set.question_set_id, params);
  return {
    data: result.rows.map(serializeQuestion),
    meta: { page: params.page, limit: params.limit, total: result.count, pages: Math.ceil(result.count / params.limit) },
  };
}

async function getQuestion(id, ownerId) {
  const question = await repository.findQuestionById(positiveId(id, 'Question ID'));
  if (!question) throw notFound('QUESTION_NOT_FOUND', 'Question was not found.');
  if (!question.set || question.set.owner_id !== Number(ownerId)) throw forbidden('NOT_QUESTION_SET_OWNER', 'Only the question-set owner may manage it.');
  return serializeQuestion(question);
}

async function createQuestion(setId, ownerId, data) {
  const valid = validateQuestion(data);
  const result = await sequelize.transaction(async (transaction) => {
    const set = await ownedSet(setId, ownerId, { transaction, lock: transaction.LOCK.UPDATE });
    await ensureEditable(set.question_set_id, transaction);
    const count = await repository.countQuestions(set.question_set_id, { transaction });
    const question = await repository.createQuestion({
      question_set_id: set.question_set_id,
      position: count + 1,
      question_text: valid.question_text,
      choices: valid.choices,
      correct_answer_index: valid.correct_answer_index,
    }, { transaction });
    await repository.createChoices(valid.choices.map((choice_text, index) => ({
      question_id: question.question_id,
      choice_text,
      position: index + 1,
      is_correct: index === valid.correct_answer_index,
    })), { transaction });
    return question;
  });
  return serializeQuestion(result);
}

async function updateQuestion(id, ownerId, data) {
  const valid = validateQuestion(data, true);
  if (!Object.keys(valid).length) throw badRequest('EMPTY_UPDATE', 'Provide question text or choices to update.');
  const updated = await sequelize.transaction(async (transaction) => {
    const question = await repository.findQuestionById(positiveId(id, 'Question ID'), {
      transaction,
      lock: transaction.LOCK.UPDATE,
      includeSet: false,
    });
    if (!question) throw notFound('QUESTION_NOT_FOUND', 'Question was not found.');
    await ownedSet(question.question_set_id, ownerId, { transaction, lock: transaction.LOCK.UPDATE });
    await ensureEditable(question.question_set_id, transaction);
    await repository.updateQuestion(question, valid, { transaction });
    if (valid.choices) {
      await repository.deleteChoices(question.question_id, { transaction });
      await repository.createChoices(valid.choices.map((choice_text, index) => ({
        question_id: question.question_id,
        choice_text,
        position: index + 1,
        is_correct: index === valid.correct_answer_index,
      })), { transaction });
    }
    return question;
  });
  return serializeQuestion(updated);
}

async function deleteQuestion(id, ownerId) {
  await sequelize.transaction(async (transaction) => {
    const question = await repository.findQuestionById(positiveId(id, 'Question ID'), {
      transaction,
      lock: transaction.LOCK.UPDATE,
      includeSet: false,
    });
    if (!question) throw notFound('QUESTION_NOT_FOUND', 'Question was not found.');
    await ownedSet(question.question_set_id, ownerId, { transaction, lock: transaction.LOCK.UPDATE });
    await ensureEditable(question.question_set_id, transaction);
    const setId = question.question_set_id;
    await repository.deleteQuestion(question, { transaction });
    // Keep the server-assigned sequence contiguous after a deletion.
    const { rows: remaining } = await repository.findQuestions(setId, { transaction, lock: transaction.LOCK.UPDATE });
    for (let index = 0; index < remaining.length; index += 1) {
      if (remaining[index].position !== index + 1) {
        await repository.updateQuestion(remaining[index], { position: index + 1 }, { transaction });
      }
    }
  });
  return { message: 'Question deleted.' };
}

async function uploadCover(id, ownerId, file) {
  if (!file) throw badRequest('COVER_REQUIRED', 'Attach one PNG or JPEG file in the cover field.');
  if (file.size > COVER_LIMIT_BYTES) {
    const { AppError } = require('../errors/app-error');
    throw new AppError(413, 'COVER_TOO_LARGE', 'Cover images must be 1 MB or smaller.');
  }
  const pngFile = file.mimetype === 'image/png' && isPng(file.buffer);
  const jpegFile = file.mimetype === 'image/jpeg' && isJpeg(file.buffer);
  if (!pngFile && !jpegFile) throw badRequest('INVALID_COVER_TYPE', 'Cover must be a valid PNG or JPEG image.');

  const set = await ownedSet(id, ownerId);
  await ensureEditable(set.question_set_id);
  await fs.mkdir(COVER_DIRECTORY, { recursive: true });
  const extension = pngFile ? '.png' : '.jpg';
  const filename = `${crypto.randomUUID()}${extension}`;
  const absolute = path.join(COVER_DIRECTORY, filename);
  const relative = `/uploads/covers/${filename}`;
  await fs.writeFile(absolute, file.buffer, { flag: 'wx' });
  try {
    await sequelize.transaction(async (transaction) => {
      const current = await ownedSet(id, ownerId, { transaction, lock: transaction.LOCK.UPDATE });
      await ensureEditable(current.question_set_id, transaction);
      await repository.updateSet(current, { cover_image_path: relative }, { transaction });
    });
  } catch (error) {
    await fs.unlink(absolute).catch(() => {});
    throw error;
  }
  return { question_set_id: set.question_set_id, cover_image_path: relative };
}

module.exports = {
  listSets,
  createSet,
  getSet,
  updateSet,
  deleteSet,
  listQuestions,
  getQuestion,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  uploadCover,
};
