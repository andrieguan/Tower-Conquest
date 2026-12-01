
// Validation rules for registration, login, and role updates.
const { body } = require('express-validator');

// Registration validation.
const registerRules = [
  body('school_id')
    .trim()
    .notEmpty()
    .withMessage('School ID is required.')
    .isLength({ min: 3, max: 20 })
    .withMessage('School ID must be 3 to 20 characters.')
    .matches(/^[A-Za-z0-9-]+$/)
    .withMessage('School ID may only contain letters, numbers, and hyphens.'),

  body('full_name')
    .trim()
    .notEmpty()
    .withMessage('Full name is required.')
    .isLength({ max: 100 })
    .withMessage('Full name must not exceed 100 characters.'),

  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required.')
    .isEmail()
    .withMessage('Enter a valid email address.')
    .normalizeEmail(),

  body('password')
    .isString()
    .withMessage('Password must be a string.')
    .bail()
    .isLength({ min: 8, max: 72 })
    .withMessage('Password must be 8 to 72 characters.')
    .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
    .withMessage('Password must contain at least one letter and one number.'),
];

// Login validation.
const loginRules = [
  body('school_id')
    .trim()
    .notEmpty()
    .withMessage('School ID is required.'),

  body('password')
    .isString()
    .notEmpty()
    .withMessage('Password is required.'),
];

// Role validation for authorized admin updates.
const roleRules = [
  body('role')
    .isIn(['PLAYER', 'HOST', 'ADMIN'])
    .withMessage('Role must be PLAYER, HOST, or ADMIN.'),
];

module.exports = {
  registerRules,
  loginRules,
  roleRules,
};
