
'use strict';

// Builds the Express app. Does NOT start listening - server.js does that.
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('node:path');
const env = require('./config/env');
const routes = require('./routes');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');

const app = express();

// Trust the first proxy (Render).
app.set('trust proxy', 1);

// Configure security headers.
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Configure allowed frontend origins.
app.use(
  cors({
    origin: (origin, callback) =>
      callback(null, !origin || env.corsOrigins.includes(origin)),
  })
);

app.use(express.json());

// Hub Contract: every endpoint lives under /api/v1
app.use('/api/v1', routes);
app.use('/uploads/covers', express.static(path.resolve(__dirname, '../uploads/covers'), {
  dotfiles: 'deny',
  fallthrough: true,
  index: false,
}));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
