'use strict';

const { Router } = require('express');

const router = Router();

router.use('/health', require('./health.routes'));
router.use('/docs', require('./docs.routes'));
router.use('/auth', require('./auth.routes'));
router.use('/game-info', require('./game-info.routes'));
router.use('/results', require('./results.routes'));
router.use('/users', require('./users.routes'));
router.use('/questions', require('./questions.routes'));
router.use('/question-sets', require('./question-sets.routes'));
router.use('/sessions', require('./sessions.routes'));

module.exports = router;
