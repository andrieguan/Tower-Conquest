'use strict';

const multer = require('multer');
const { AppError, badRequest } = require('../errors/app-error');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    if (!['image/png', 'image/jpeg'].includes(file.mimetype)) {
      return callback(badRequest('INVALID_COVER_TYPE', 'Cover must be a PNG or JPEG image.'));
    }
    return callback(null, true);
  },
});

function uploadCover(req, res, next) {
  upload.single('cover')(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError(413, 'COVER_TOO_LARGE', 'Cover images must be 1 MB or smaller.'));
    }
    if (error instanceof multer.MulterError && error.code === 'LIMIT_UNEXPECTED_FILE') {
      return next(badRequest('INVALID_COVER_UPLOAD', 'Upload exactly one file using the cover field.'));
    }
    return next(error);
  });
}

module.exports = { uploadCover };
