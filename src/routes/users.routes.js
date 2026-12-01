
'use strict';

const { Router } = require('express');

const currentUser = require('../middlewares/current-user');
const requireUser = require('../middlewares/require-user');
const { validate } = require('../middlewares/validate');
const { roleRules } = require('../validators/auth.validator');
const usersController = require('../controllers/users.controller');

const router = Router();

// All user-management routes require an ADMIN account.
router.use(currentUser);
router.use(requireUser('ADMIN'));

// GET /api/v1/users
router.get('/', usersController.getUsers);

// PATCH /api/v1/users/:id/role
router.patch(
  '/:id/role',
  roleRules,
  validate,
  usersController.updateUserRole
);

module.exports = router;
