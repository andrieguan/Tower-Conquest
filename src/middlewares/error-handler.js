
'use strict';

// Last stop for any error thrown in a route.
// The client gets clean JSON; the stack trace stays in the server log.
function errorHandler(err, req, res, next) {
  console.error(err);

  const status = err.status || 500;
  const isServerFault = status >= 500;

  const errorResponse = {
    code: isServerFault ? 'INTERNAL_ERROR' : err.code || 'BAD_REQUEST',
    message: isServerFault
      ? 'Something went wrong on the server.'
      : err.message,
  };

  // Include validation details without exposing internal server errors.
  if (!isServerFault && err.details) {
    errorResponse.details = err.details;
  }

  return res.status(status).json({
    error: errorResponse,
  });
}

module.exports = errorHandler;
