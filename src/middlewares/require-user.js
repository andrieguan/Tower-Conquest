
'use strict';

const {
  unauthorized,
  forbidden,
} = require('../errors/app-error');

// Require a logged-in user and optionally check their role.
function requireUser(requiredRole) {
  return function (req, res, next) {
    if (!req.user) {
      return next(unauthorized());
    }

    // Compare roles without considering uppercase or lowercase.
    if (
      requiredRole &&
      req.user.role.toUpperCase() !== requiredRole.toUpperCase()
    ) {
      return next(forbidden());
    }

    // Allow authorized users to continue.
    return next();
  };
}

module.exports = requireUser;
