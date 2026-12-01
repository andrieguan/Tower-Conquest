
'use strict';

const authService = require('../services/auth.service');

// POST /api/v1/auth/register
async function register(req, res) {
  const user = await authService.register(req.body);

  return res.status(201).json({ user });
}

// POST /api/v1/auth/login
async function login(req, res) {
  const result = await authService.login(
    req.body.school_id,
    req.body.password
  );

  return res.status(200).json(result);
}

// GET /api/v1/auth/me
async function getMe(req, res) {
  const user = await authService.getMe(req.user.user_id);

  return res.status(200).json({ user });
}

module.exports = {
  register,
  login,
  getMe,
};
