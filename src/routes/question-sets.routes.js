'use strict';

const { Router } = require('express');
const currentUser = require('../middlewares/current-user');
const requireUser = require('../middlewares/require-user');
const { uploadCover } = require('../middlewares/cover-upload');
const controller = require('../controllers/question-sets.controller');

const router = Router();
router.use(currentUser);
router.use(requireUser());

router.get('/', controller.list);
router.post('/', controller.create);
router.get('/:id/questions', controller.listQuestions);
router.post('/:id/questions', controller.createQuestion);
router.put('/:id/cover', uploadCover, controller.uploadCover);
router.get('/:id', controller.getOne);
router.patch('/:id', controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
