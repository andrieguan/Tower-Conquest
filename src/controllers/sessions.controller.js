'use strict';

const service = require('../services/gameplay.service');

async function create(req, res) {
  const session = await service.createSession(req.body, req.user);
  return res.status(201).json({ data: session });
}

async function getOne(req, res) {
  return res.status(200).json({ data: await service.getSession(req.params.code, req.user.user_id) });
}

async function patch(req, res) {
  const session = await service.patchSession(req.params.code, req.user.user_id, req.body);
  return res.status(200).json({ data: session });
}

async function join(req, res) {
  const result = await service.joinSession(req.params.code, req.user);
  return res.status(result.created ? 201 : 200).json({ data: result.player });
}

async function question(req, res) {
  return res.status(200).json({ data: await service.getCurrentQuestion(req.params.code, req.user.user_id) });
}

async function answer(req, res) {
  return res.status(201).json({ data: await service.submitAnswer(req.params.code, req.user.user_id, req.body) });
}

async function leaderboard(req, res) {
  return res.status(200).json({ data: await service.getLeaderboard(req.params.code, req.user.user_id, req.query.limit) });
}

module.exports = { create, getOne, patch, join, question, answer, leaderboard };
