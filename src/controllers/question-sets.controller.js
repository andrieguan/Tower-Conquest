'use strict';

const service = require('../services/question-sets.service');

async function list(req, res) {
  res.status(200).json(await service.listSets(req.user.user_id, req.query));
}

async function create(req, res) {
  const questionSet = await service.createSet(req.user.user_id, req.body);
  res.status(201).json({ data: questionSet });
}

async function getOne(req, res) {
  const includeQuestions = req.query.include === 'questions';
  const questionSet = await service.getSet(req.params.id, req.user.user_id, includeQuestions);
  res.status(200).json({ data: questionSet });
}

async function update(req, res) {
  const questionSet = await service.updateSet(req.params.id, req.user.user_id, req.body);
  res.status(200).json({ data: questionSet });
}

async function remove(req, res) {
  res.status(200).json(await service.deleteSet(req.params.id, req.user.user_id));
}

async function listQuestions(req, res) {
  res.status(200).json(await service.listQuestions(req.params.id, req.user.user_id, req.query));
}

async function createQuestion(req, res) {
  const question = await service.createQuestion(req.params.id, req.user.user_id, req.body);
  res.status(201).json({ data: question });
}

async function getQuestion(req, res) {
  res.status(200).json({ data: await service.getQuestion(req.params.id, req.user.user_id) });
}

async function updateQuestion(req, res) {
  res.status(200).json({ data: await service.updateQuestion(req.params.id, req.user.user_id, req.body) });
}

async function removeQuestion(req, res) {
  res.status(200).json(await service.deleteQuestion(req.params.id, req.user.user_id));
}

async function uploadCover(req, res) {
  res.status(200).json({ data: await service.uploadCover(req.params.id, req.user.user_id, req.file) });
}

module.exports = {
  list,
  create,
  getOne,
  update,
  remove,
  listQuestions,
  createQuestion,
  getQuestion,
  updateQuestion,
  removeQuestion,
  uploadCover,
};
