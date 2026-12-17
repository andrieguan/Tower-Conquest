'use strict';

const { Router } = require('express');
const questionsController = require('../controllers/questions.controller');
const currentUser = require('../middlewares/current-user');
const requireUser = require('../middlewares/require-user');

const router = Router();

router.get('/', questionsController.getQuestions);
router.get('/:id', currentUser, requireUser(), questionsController.getQuestion);
router.patch('/:id', currentUser, requireUser(), questionsController.updateQuestion);
router.delete('/:id', currentUser, requireUser(), questionsController.deleteQuestion);

module.exports = router;
