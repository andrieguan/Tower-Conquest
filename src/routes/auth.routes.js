
'use strict';

const { Router } = require('express');
const controller = require('../controllers/auth.controller');
const currentUser = require('../middlewares/current-user');
const { validate } = require('../middlewares/validate');
const requireUser = require('../middlewares/require-user');
const {
  registerRules,
  loginRules,
} = require('../validators/auth.validator');

const router = Router();

// Register a new player account.
router.post(
  '/register',
  registerRules,
  validate,
  controller.register
);

// Log in and receive a JWT.
router.post(
  '/login',
  loginRules,
  validate,
  controller.login
);

// Get the currently authenticated user's profile.
router.get(
  '/me',
  currentUser,
  requireUser(),
  controller.getMe
);

module.exports = router;
