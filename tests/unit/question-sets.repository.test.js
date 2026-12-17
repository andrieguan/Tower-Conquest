
'use strict';

jest.mock('../../src/models', () => ({
  QuestionSet: {
    findAll: jest.fn(),
    count: jest.fn(),
    findByPk: jest.fn(),
    create: jest.fn(),
  },
  Question: {
    findAll: jest.fn(),
    count: jest.fn(),
    findByPk: jest.fn(),
    create: jest.fn(),
  },
  QuestionChoice: {
    findAll: jest.fn(),
    bulkCreate: jest.fn(),
    destroy: jest.fn(),
  },
  GameSession: {
    count: jest.fn(),
  },
}));

const {
  QuestionSet,
  Question,
  QuestionChoice,
  GameSession,
} = require('../../src/models');

const { Op } = require('sequelize');

const repository = require('../../src/repositories/question-sets.repository');

describe('Question Sets Repository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('findAllOwned()', () => {
    test('finds owned sets with pagination and sorting', async () => {
      const rows = [{ question_set_id: 1, title: 'Math' }];

      QuestionSet.findAll.mockResolvedValue(rows);
      QuestionSet.count.mockResolvedValue(1);

      const result = await repository.findAllOwned(5, {
        page: 2,
        limit: 10,
        search: '',
        sort: 'title',
        order: 'ASC',
      });

      expect(result).toEqual({ rows, count: 1 });

      expect(QuestionSet.findAll).toHaveBeenCalledWith({
        where: { owner_id: 5 },
        order: [['title', 'ASC']],
        limit: 10,
        offset: 10,
      });

      expect(QuestionSet.count).toHaveBeenCalledWith({
        where: { owner_id: 5 },
      });
    });

    test('filters owned sets by title search', async () => {
      QuestionSet.findAll.mockResolvedValue([]);
      QuestionSet.count.mockResolvedValue(0);

      await repository.findAllOwned(5, {
        page: 1,
        limit: 10,
        search: 'science',
        sort: 'title',
        order: 'DESC',
      });

      const findOptions = QuestionSet.findAll.mock.calls[0][0];

      expect(findOptions.where.owner_id).toBe(5);
      expect(findOptions.where.title[Op.iLike]).toBe('%science%');

      expect(QuestionSet.count).toHaveBeenCalledWith({
        where: findOptions.where,
      });
    });
  });

  describe('findById()', () => {
    test('finds a set without including questions by default', async () => {
      const set = { question_set_id: 1 };
      QuestionSet.findByPk.mockResolvedValue(set);

      await expect(repository.findById(1)).resolves.toBe(set);

      expect(QuestionSet.findByPk).toHaveBeenCalledWith(1, {
        include: undefined,
      });
    });

    test('includes questions and answer choices when requested', async () => {
      QuestionSet.findByPk.mockResolvedValue({ question_set_id: 1 });

      await repository.findById(1, {
        includeQuestions: true,
        transaction: 'test-transaction',
      });

      const options = QuestionSet.findByPk.mock.calls[0][1];

      expect(options.transaction).toBe('test-transaction');
      expect(options.include).toHaveLength(1);
      expect(options.include[0].model).toBe(Question);
      expect(options.include[0].as).toBe('questions');
      expect(options.include[0].separate).toBe(true);
      expect(options.include[0].include[0].model).toBe(QuestionChoice);
      expect(options.include[0].include[0].as).toBe('answerChoices');
    });
  });

  describe('findQuestionById()', () => {
    test('includes the parent set by default', async () => {
      const question = { question_id: 1 };
      Question.findByPk.mockResolvedValue(question);

      await expect(repository.findQuestionById(1)).resolves.toBe(question);

      expect(Question.findByPk).toHaveBeenCalledWith(1, {
        include: [{ model: QuestionSet, as: 'set' }],
      });
    });

    test('can exclude the parent set', async () => {
      Question.findByPk.mockResolvedValue(null);

      await repository.findQuestionById(1, {
        includeSet: false,
        transaction: 'test-transaction',
      });

      expect(Question.findByPk).toHaveBeenCalledWith(1, {
        transaction: 'test-transaction',
        include: undefined,
      });
    });
  });

  describe('findQuestions()', () => {
    test('finds questions with default sorting and no pagination', async () => {
      const rows = [{ question_id: 1 }];
      Question.findAll.mockResolvedValue(rows);
      Question.count.mockResolvedValue(1);

      const result = await repository.findQuestions(10);

      expect(result).toEqual({ rows, count: 1 });

      const findOptions = Question.findAll.mock.calls[0][0];

      expect(findOptions.where).toEqual({ question_set_id: 10 });
      expect(findOptions.order).toEqual([
        ['position', 'ASC'],
        ['question_id', 'ASC'],
      ]);
      expect(findOptions.limit).toBeUndefined();
      expect(findOptions.offset).toBeUndefined();

      expect(Question.count).toHaveBeenCalledWith({
        where: { question_set_id: 10 },
        transaction: undefined,
      });
    });

    test('filters and paginates questions', async () => {
      Question.findAll.mockResolvedValue([]);
      Question.count.mockResolvedValue(3);

      await repository.findQuestions(10, {
        page: 2,
        limit: 5,
        search: 'algebra',
        sort: 'question_text',
        order: 'DESC',
      });

      const findOptions = Question.findAll.mock.calls[0][0];

      expect(findOptions.where.question_set_id).toBe(10);
      expect(findOptions.where.question_text[Op.iLike])
        .toBe('%algebra%');

      expect(findOptions.limit).toBe(5);
      expect(findOptions.offset).toBe(5);
      expect(findOptions.order).toEqual([
        ['question_text', 'DESC'],
        ['question_id', 'DESC'],
      ]);
    });

    test('passes additional query options and transaction to count', async () => {
      Question.findAll.mockResolvedValue([]);
      Question.count.mockResolvedValue(0);

      const transaction = { id: 'test-transaction' };

      await repository.findQuestions(10, {
        transaction,
        logging: false,
      });

      const findOptions = Question.findAll.mock.calls[0][0];

      expect(findOptions.transaction).toBe(transaction);
      expect(findOptions.logging).toBe(false);

      expect(Question.count).toHaveBeenCalledWith({
        where: { question_set_id: 10 },
        transaction,
      });
    });
  });

  describe('findChoices()', () => {
    test('finds choices ordered by position and choice ID', async () => {
      const choices = [{ choice_id: 1 }];
      QuestionChoice.findAll.mockResolvedValue(choices);

      await expect(repository.findChoices(20)).resolves.toBe(choices);

      expect(QuestionChoice.findAll).toHaveBeenCalledWith({
        where: { question_id: 20 },
        order: [
          ['position', 'ASC'],
          ['choice_id', 'ASC'],
        ],
      });
    });
  });

  describe('countGames() and countQuestions()', () => {
    test('counts games for a question set', async () => {
      GameSession.count.mockResolvedValue(4);

      await expect(repository.countGames(10)).resolves.toBe(4);

      expect(GameSession.count).toHaveBeenCalledWith({
        where: { question_set_id: 10 },
      });
    });

    test('counts questions for a question set', async () => {
      Question.count.mockResolvedValue(8);

      await expect(repository.countQuestions(10)).resolves.toBe(8);

      expect(Question.count).toHaveBeenCalledWith({
        where: { question_set_id: 10 },
      });
    });
  });

  describe('Question set operations', () => {
    test('creates a question set', async () => {
      const data = { title: 'Mathematics' };
      const options = { transaction: 'test-transaction' };
      const set = { question_set_id: 1 };

      QuestionSet.create.mockResolvedValue(set);

      await expect(repository.createSet(data, options)).resolves.toBe(set);

      expect(QuestionSet.create).toHaveBeenCalledWith(data, options);
    });

    test('updates a question set', async () => {
      const data = { title: 'Updated Mathematics' };
      const options = { transaction: 'test-transaction' };
      const set = {
        update: jest.fn().mockResolvedValue({ title: data.title }),
      };

      await repository.updateSet(set, data, options);

      expect(set.update).toHaveBeenCalledWith(data, options);
    });

    test('deletes a question set', async () => {
      const options = { transaction: 'test-transaction' };
      const set = {
        destroy: jest.fn().mockResolvedValue(1),
      };

      await expect(repository.deleteSet(set, options)).resolves.toBe(1);

      expect(set.destroy).toHaveBeenCalledWith(options);
    });
  });

  describe('Question operations', () => {
    test('creates a question', async () => {
      const data = { question_text: 'What is 2 + 2?' };
      const options = { transaction: 'test-transaction' };
      const question = { question_id: 1 };

      Question.create.mockResolvedValue(question);

      await expect(
        repository.createQuestion(data, options)
      ).resolves.toBe(question);

      expect(Question.create).toHaveBeenCalledWith(data, options);
    });

    test('updates a question', async () => {
      const data = { question_text: 'Updated question' };
      const options = { transaction: 'test-transaction' };
      const question = {
        update: jest.fn().mockResolvedValue(data),
      };

      await repository.updateQuestion(question, data, options);

      expect(question.update).toHaveBeenCalledWith(data, options);
    });

    test('deletes a question', async () => {
      const options = { transaction: 'test-transaction' };
      const question = {
        destroy: jest.fn().mockResolvedValue(1),
      };

      await expect(
        repository.deleteQuestion(question, options)
      ).resolves.toBe(1);

      expect(question.destroy).toHaveBeenCalledWith(options);
    });
  });

  describe('Choice operations', () => {
    test('creates multiple choices', async () => {
      const rows = [
        { question_id: 1, choice_text: 'A' },
        { question_id: 1, choice_text: 'B' },
      ];
      const options = { transaction: 'test-transaction' };

      QuestionChoice.bulkCreate.mockResolvedValue(rows);

      await expect(
        repository.createChoices(rows, options)
      ).resolves.toBe(rows);

      expect(QuestionChoice.bulkCreate).toHaveBeenCalledWith(rows, options);
    });

    test('deletes choices belonging to a question', async () => {
      const options = { transaction: 'test-transaction' };
      QuestionChoice.destroy.mockResolvedValue(2);

      await expect(
        repository.deleteChoices(20, options)
      ).resolves.toBe(2);

      expect(QuestionChoice.destroy).toHaveBeenCalledWith({
        where: { question_id: 20 },
        transaction: 'test-transaction',
      });
    });
  });
});
