'use strict';

const questionsService = require('../services/questions.service');
const questionSetsService = require('../services/question-sets.service');

async function getQuestions(req, res, next) {
  try {
    const result = await questionsService.listQuestions(req.query);

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function getQuestion(req, res) {
  const data = await questionSetsService.getQuestion(req.params.id, req.user.user_id);
  res.status(200).json({ data });
}

async function updateQuestion(req, res) {
  const data = await questionSetsService.updateQuestion(req.params.id, req.user.user_id, req.body);
  res.status(200).json({ data });
}

async function deleteQuestion(req, res) {
  res.status(200).json(await questionSetsService.deleteQuestion(req.params.id, req.user.user_id));
}

module.exports = {
  getQuestions,
  getQuestion,
  updateQuestion,
  deleteQuestion,
};
