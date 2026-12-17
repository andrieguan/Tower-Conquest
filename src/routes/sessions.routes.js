'use strict';

const { Router } = require('express');
const currentUser = require('../middlewares/current-user');
const requireUser = require('../middlewares/require-user');
const controller = require('../controllers/sessions.controller');

const router = Router();
router.use(currentUser);
router.use(requireUser());

router.post('/', requireUser('HOST'), controller.create);
router.get('/:code', controller.getOne);
router.patch('/:code', requireUser('HOST'), controller.patch);
router.post('/:code/players', controller.join);
router.get('/:code/question', controller.question);
router.post('/:code/answers', controller.answer);
router.get('/:code/leaderboard', controller.leaderboard);

module.exports = router;
