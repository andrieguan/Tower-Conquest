
'use strict';

const userRepository = require('../repositories/user.repository');

const {
  badRequest,
  notFound,
  forbidden,
  conflict,
} = require('../errors/app-error');

// GET /api/v1/users
async function getUsers(req, res) {
  const users = await userRepository.findAll();

  res.status(200).json({
    users: users.map((user) => ({
      user_id: user.user_id,
      username: user.username,
      school_id: user.school_id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
      updated_at: user.updated_at,
    })),
  });
}

// PATCH /api/v1/users/:id/role
async function updateUserRole(req, res) {
  const userId = Number(req.params.id);

  if (!Number.isInteger(userId) || userId <= 0) {
    throw badRequest(
      'INVALID_USER_ID',
      'User ID must be a positive integer.'
    );
  }

  const user = await userRepository.findById(userId);

  if (!user) {
    throw notFound(
      'USER_NOT_FOUND',
      'User account was not found.'
    );
  }

  // Prevent an administrator from removing their own admin role.
  if (
    req.user.user_id === userId &&
    user.role.toUpperCase() === 'ADMIN' &&
    req.body.role !== 'ADMIN'
  ) {
    throw forbidden(
      'SELF_DEMOTION_NOT_ALLOWED',
      'Administrators cannot remove their own admin role.'
    );
  }

  // Prevent removing the last administrator.
  if (
    user.role.toUpperCase() === 'ADMIN' &&
    req.body.role !== 'ADMIN'
  ) {
    const adminCount = await userRepository.countAdmins();

    if (adminCount <= 1) {
      throw conflict(
        'LAST_ADMIN_REQUIRED',
        'The system must have at least one administrator.'
      );
    }
  }

  await userRepository.update(user, {
    role: req.body.role,
  });

  res.status(200).json({
    message: 'User role updated successfully.',
    user: {
      user_id: user.user_id,
      username: user.username,
      school_id: user.school_id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
      updated_at: user.updated_at,
    },
  });
}

module.exports = {
  getUsers,
  updateUserRole,
};
