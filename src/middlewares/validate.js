
'use strict';

const { validationResult } = require('express-validator');
const { badRequest } = require('../errors/app-error');

// Check the validation rules before allowing the controller to run.
function validate(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return next(
      badRequest(
        'VALIDATION_ERROR',
        'Please check the submitted information.',
        errors.array()
      )
    );
  }

  return next();
}

module.exports = { validate };
