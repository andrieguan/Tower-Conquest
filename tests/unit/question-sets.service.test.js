
'use strict';

jest.mock('../../src/repositories/question-sets.repository', () => ({
  findAllOwned: jest.fn(),
  findById: jest.fn(),
  findQuestionById: jest.fn(),
  findQuestions: jest.fn(),
  countGames: jest.fn(),
  countQuestions: jest.fn(),
  createSet: jest.fn(),
  updateSet: jest.fn(),
  deleteSet: jest.fn(),
  createQuestion: jest.fn(),
  updateQuestion: jest.fn(),
  deleteQuestion: jest.fn(),
  createChoices: jest.fn(),
  deleteChoices: jest.fn(),
}));

jest.mock('../../src/models', () => ({
  sequelize: { transaction: jest.fn() },
}));

const repository = require('../../src/repositories/question-sets.repository');
const { sequelize } = require('../../src/models');
const service = require('../../src/services/question-sets.service');

describe('Question set service', () => {
  const transaction = { LOCK: { UPDATE: 'UPDATE' } };

  const set = {
    question_set_id: 12,
    owner_id: 5,
    title: 'Networking',
    description: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    sequelize.transaction.mockImplementation((work) => work(transaction));
    repository.findById.mockResolvedValue(set);
    repository.countGames.mockResolvedValue(0);
  });

  // Original tests

  test('rejects question payloads without exactly one valid correct answer index', async () => {
    await expect(service.createQuestion(12, 5, {
      question_text: 'Choose one',
      choices: ['A', 'B'],
      correct_answer_index: 2,
    })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_CORRECT_ANSWER',
    });

    expect(repository.createQuestion).not.toHaveBeenCalled();
  });

  test('assigns question and choice positions on the server', async () => {
    repository.countQuestions.mockResolvedValue(1);

    repository.createQuestion.mockResolvedValue({
      question_id: 44,
      question_set_id: 12,
      position: 2,
      question_text: 'Choose one',
      choices: ['A', 'B'],
      correct_answer_index: 1,
    });

    repository.createChoices.mockResolvedValue([]);

    const result = await service.createQuestion(12, 5, {
      question_text: ' Choose one ',
      choices: [' A ', ' B '],
      correct_answer_index: 1,
      position: 999,
    });

    expect(result.position).toBe(2);

    expect(repository.createQuestion).toHaveBeenCalledWith(
      expect.objectContaining({ position: 2 }),
      { transaction }
    );

    expect(repository.createChoices).toHaveBeenCalledWith([
      expect.objectContaining({ position: 1, is_correct: false }),
      expect.objectContaining({ position: 2, is_correct: true }),
    ], { transaction });

    expect(repository.createChoices.mock.calls[0][0]
      .filter((choice) => choice.is_correct)).toHaveLength(1);
  });

  test('returns 403 when a different user manages a question set', async () => {
    await expect(service.getSet(12, 6)).rejects.toMatchObject({
      status: 403,
      code: 'NOT_QUESTION_SET_OWNER',
    });
  });

  test('freezes a set after a game uses it', async () => {
    repository.countGames.mockResolvedValue(1);

    await expect(service.updateSet(12, 5, {
      title: 'Changed',
    })).rejects.toMatchObject({
      status: 409,
      code: 'QUESTION_SET_IN_USE',
    });

    expect(repository.updateSet).not.toHaveBeenCalled();
  });

  test('uses snake-case database sort fields for set question listing', async () => {
    repository.findQuestions.mockResolvedValue({ rows: [], count: 0 });

    const result = await service.listQuestions(12, 5, {
      sort: 'created_at',
      order: 'DESC',
    });

    expect(result.meta).toMatchObject({
      page: 1,
      limit: 10,
      total: 0,
      pages: 0,
    });

    expect(repository.findQuestions).toHaveBeenCalledWith(
      12,
      expect.objectContaining({
        sort: 'created_at',
        order: 'DESC',
      })
    );
  });

  // Question-set listing and validation

  test('lists question sets with normalized pagination', async () => {
    repository.findAllOwned.mockResolvedValue({
      rows: [set],
      count: 1,
    });

    const result = await service.listSets(5, {
      page: '2',
      limit: '5',
      sort: 'title',
      order: 'desc',
      q: ' Network ',
    });

    expect(result.data).toHaveLength(1);

    expect(result.meta).toEqual({
      page: 2,
      limit: 5,
      total: 1,
      pages: 1,
    });

    expect(repository.findAllOwned).toHaveBeenCalledWith(5, {
      page: 2,
      limit: 5,
      sort: 'title',
      order: 'DESC',
      search: 'Network',
    });
  });

  test('rejects invalid question-set IDs', async () => {
    await expect(service.getSet('abc', 5)).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_ID',
    });
  });

  test('rejects invalid page numbers', async () => {
    await expect(service.listSets(5, { page: 0 })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_PAGE',
    });
  });

  test('rejects invalid list limits', async () => {
    await expect(service.listSets(5, { limit: 101 })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_LIMIT',
    });
  });

  test('rejects unsupported question-set sort fields', async () => {
    await expect(service.listSets(5, {
      sort: 'password_hash',
    })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_SORT',
    });
  });

  test('rejects invalid list order', async () => {
    await expect(service.listSets(5, {
      order: 'SIDEWAYS',
    })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_ORDER',
    });
  });

  // Question-set CRUD

  test('creates a question set and assigns its owner', async () => {
    repository.createSet.mockResolvedValue(set);

    const result = await service.createSet(5, {
      title: ' Networking ',
      description: ' Basic networking ',
    });

    expect(repository.createSet).toHaveBeenCalledWith({
      title: 'Networking',
      description: 'Basic networking',
      owner_id: 5,
    }, { transaction });

    expect(result.title).toBe('Networking');
  });

  test('rejects an empty question-set title', async () => {
    await expect(service.createSet(5, {
      title: '  ',
    })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_QUESTION_SET',
    });

    expect(repository.createSet).not.toHaveBeenCalled();
  });

  test('rejects a question-set title longer than 160 characters', async () => {
    await expect(service.createSet(5, {
      title: 'A'.repeat(161),
    })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_QUESTION_SET',
    });
  });

  test('rejects a non-text question-set description', async () => {
    await expect(service.createSet(5, {
      title: 'Networking',
      description: 123,
    })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_QUESTION_SET',
    });
  });

  test('gets a question set with its questions', async () => {
    const setWithQuestions = {
      ...set,
      questions: [{
        question_id: 44,
        question_set_id: 12,
        position: 1,
        question_text: 'What is a network?',
        choices: ['A', 'B'],
      }],
    };

    repository.findById.mockResolvedValue(setWithQuestions);

    const result = await service.getSet(12, 5, true);

    expect(repository.findById).toHaveBeenCalledWith(12, {
      includeQuestions: true,
    });

    expect(result.questions).toHaveLength(1);
    expect(result.questions[0].question_text).toBe('What is a network?');
  });

  test('returns not found when a question set does not exist', async () => {
    repository.findById.mockResolvedValue(null);

    await expect(service.getSet(12, 5)).rejects.toMatchObject({
      status: 404,
      code: 'QUESTION_SET_NOT_FOUND',
    });
  });

  test('rejects an empty question-set update', async () => {
    await expect(service.updateSet(12, 5, {})).rejects.toMatchObject({
      status: 400,
      code: 'EMPTY_UPDATE',
    });
  });

  test('updates a question set successfully', async () => {
    const updatedSet = {
      ...set,
      title: 'Updated Networking',
    };

    repository.updateSet.mockResolvedValue(updatedSet);

    const result = await service.updateSet(12, 5, {
      title: 'Updated Networking',
    });

    expect(repository.updateSet).toHaveBeenCalledWith(
      set,
      { title: 'Updated Networking' },
      { transaction }
    );

    expect(result.title).toBe('Updated Networking');
  });

  test('deletes a question set successfully', async () => {
    repository.deleteSet.mockResolvedValue(undefined);

    const result = await service.deleteSet(12, 5);

    expect(repository.deleteSet).toHaveBeenCalledWith(
      set,
      { transaction }
    );

    expect(result).toEqual({
      message: 'Question set deleted.',
    });
  });

  // Question listing and retrieval

  test('lists questions with pagination metadata', async () => {
    repository.findQuestions.mockResolvedValue({
      rows: [{
        question_id: 44,
        question_set_id: 12,
        position: 1,
        question_text: 'What is a network?',
        choices: ['A', 'B'],
      }],
      count: 1,
    });

    const result = await service.listQuestions(12, 5, {
      page: 1,
      limit: 5,
    });

    expect(result.data).toHaveLength(1);

    expect(result.meta).toEqual({
      page: 1,
      limit: 5,
      total: 1,
      pages: 1,
    });
  });

  test('rejects an unsupported question sort field', async () => {
    await expect(service.listQuestions(12, 5, {
      sort: 'password_hash',
    })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_SORT',
    });
  });

  test('gets a question owned by the current user', async () => {
    repository.findQuestionById.mockResolvedValue({
      question_id: 44,
      question_set_id: 12,
      position: 1,
      question_text: 'What is a network?',
      choices: ['A', 'B'],
      set: { owner_id: 5 },
    });

    const result = await service.getQuestion(44, 5);

    expect(result.question_id).toBe(44);
    expect(result.question_text).toBe('What is a network?');
  });

  test('returns not found for a missing question', async () => {
    repository.findQuestionById.mockResolvedValue(null);

    await expect(service.getQuestion(44, 5)).rejects.toMatchObject({
      status: 404,
      code: 'QUESTION_NOT_FOUND',
    });
  });

  test('rejects question access when its set has another owner', async () => {
    repository.findQuestionById.mockResolvedValue({
      question_id: 44,
      question_set_id: 12,
      set: { owner_id: 6 },
    });

    await expect(service.getQuestion(44, 5)).rejects.toMatchObject({
      status: 403,
      code: 'NOT_QUESTION_SET_OWNER',
    });
  });

  // Question validation and updates

  test('rejects question data without question text', async () => {
    await expect(service.createQuestion(12, 5, {
      choices: ['A', 'B'],
      correct_answer_index: 0,
    })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_QUESTION',
    });
  });

  test('rejects question choices supplied without a correct answer index', async () => {
    await expect(service.createQuestion(12, 5, {
      question_text: 'Choose one',
      choices: ['A', 'B'],
    })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_QUESTION',
    });
  });

  test('rejects an empty question update', async () => {
    await expect(service.updateQuestion(44, 5, {})).rejects.toMatchObject({
      status: 400,
      code: 'EMPTY_UPDATE',
    });
  });

  test('updates question text without replacing its choices', async () => {
    const question = {
      question_id: 44,
      question_set_id: 12,
      position: 1,
      question_text: 'Old question',
      choices: ['A', 'B'],
    };

    repository.findQuestionById.mockResolvedValue(question);

    repository.updateQuestion.mockImplementation(async (item, changes) => {
      Object.assign(item, changes);
      return item;
    });

    const result = await service.updateQuestion(44, 5, {
      question_text: ' New question ',
    });

    expect(result.question_text).toBe('New question');

    expect(repository.updateQuestion).toHaveBeenCalledWith(
      question,
      { question_text: 'New question' },
      { transaction }
    );

    expect(repository.deleteChoices).not.toHaveBeenCalled();
    expect(repository.createChoices).not.toHaveBeenCalled();
  });

  test('replaces choices when updating a question', async () => {
    const question = {
      question_id: 44,
      question_set_id: 12,
      position: 1,
      question_text: 'Choose one',
      choices: ['Old A', 'Old B'],
    };

    repository.findQuestionById.mockResolvedValue(question);
    repository.updateQuestion.mockResolvedValue(question);
    repository.deleteChoices.mockResolvedValue(2);
    repository.createChoices.mockResolvedValue([]);

    await service.updateQuestion(44, 5, {
      choices: ['New A', 'New B'],
      correct_answer_index: 1,
    });

    expect(repository.deleteChoices).toHaveBeenCalledWith(
      44,
      { transaction }
    );

    expect(repository.createChoices).toHaveBeenCalledWith([
      expect.objectContaining({
        choice_text: 'New A',
        position: 1,
        is_correct: false,
      }),
      expect.objectContaining({
        choice_text: 'New B',
        position: 2,
        is_correct: true,
      }),
    ], { transaction });
  });

  test('returns not found when updating a missing question', async () => {
    repository.findQuestionById.mockResolvedValue(null);

    await expect(service.updateQuestion(44, 5, {
      question_text: 'Updated question',
    })).rejects.toMatchObject({
      status: 404,
      code: 'QUESTION_NOT_FOUND',
    });
  });

  test('deletes a question and corrects remaining positions', async () => {
    const question = {
      question_id: 44,
      question_set_id: 12,
      position: 1,
    };

    const remaining = [
      { question_id: 45, position: 2 },
      { question_id: 46, position: 3 },
    ];

    repository.findQuestionById.mockResolvedValue(question);
    repository.findQuestions.mockResolvedValue({
      rows: remaining,
      count: 2,
    });

    const result = await service.deleteQuestion(44, 5);

    expect(repository.deleteQuestion).toHaveBeenCalledWith(
      question,
      { transaction }
    );

    expect(repository.updateQuestion).toHaveBeenNthCalledWith(
      1,
      remaining[0],
      { position: 1 },
      { transaction }
    );

    expect(repository.updateQuestion).toHaveBeenNthCalledWith(
      2,
      remaining[1],
      { position: 2 },
      { transaction }
    );

    expect(result).toEqual({
      message: 'Question deleted.',
    });
  });

  // Cover upload validation

  test('rejects cover upload when no file is provided', async () => {
    await expect(service.uploadCover(12, 5, null)).rejects.toMatchObject({
      status: 400,
      code: 'COVER_REQUIRED',
    });
  });

  test('rejects cover images larger than 1 MB', async () => {
    await expect(service.uploadCover(12, 5, {
      size: 1024 * 1024 + 1,
    })).rejects.toMatchObject({
      status: 413,
      code: 'COVER_TOO_LARGE',
    });
  });

  test('rejects an unsupported cover image type', async () => {
    await expect(service.uploadCover(12, 5, {
      size: 100,
      mimetype: 'image/gif',
      buffer: Buffer.from('not an image'),
    })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_COVER_TYPE',
    });
  });
});
