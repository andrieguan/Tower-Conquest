
'use strict';

const userRepository = require('../repositories/user.repository');
const password = require('../security/password');
const token = require('../security/token');
const env = require('../config/env');

const {
  unauthorized,
  conflict,
  notFound,
} = require('../errors/app-error');
// Remove sensitive information before returning a user to the client.
function toJson(user) {
  return {
    user_id: user.user_id,
    username: user.username,
    school_id: user.school_id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

// Register a new player account.
async function register(data) {
  const existingSchoolId = await userRepository.findBySchoolId(data.school_id);

  if (existingSchoolId) {
    throw conflict('SCHOOL_ID_EXISTS', 'This school ID is already registered.');
  }

  const existingEmail = await userRepository.findByEmail(data.email);

  if (existingEmail) {
    throw conflict('EMAIL_EXISTS', 'This email address is already registered.');
  }

  const existingUsername = await userRepository.findByUsername(data.school_id);

  if (existingUsername) {
    throw conflict('USERNAME_EXISTS', 'This username is already registered.');
  }

  const passwordHash = await password.hash(data.password);

  const user = await userRepository.create({
    username: data.school_id,
    school_id: data.school_id,
    full_name: data.full_name,
    email: data.email,
    role: 'PLAYER',
    password_hash: passwordHash,
  });

  return toJson(user);
}

// Log in using school ID and password.
async function login(schoolId, plainPassword) {
  const user = await userRepository.findForLogin(schoolId);

  const validPassword = await password.matches(
    plainPassword,
    user ? user.password_hash : null
  );

  if (!user || !validPassword) {
    throw unauthorized(
      'Invalid school ID or password.',
      'INVALID_CREDENTIALS'
    );
  }

  return {
    token: token.issue(user),
    token_type: 'Bearer',
    expires_in: env.jwtExpiresIn,
    user: toJson(user),
  };
}

// Get the currently authenticated user's public information.
async function getMe(userId) {
  const user = await userRepository.findById(userId);

  if (!user) {
    throw notFound('USER_NOT_FOUND', 'User account was not found.');
  }

  return toJson(user);
}

module.exports = {
  register,
  login,
  getMe,
};
