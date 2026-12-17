
'use strict';

jest.mock('../../src/repositories/questions.repository', () => ({
  ALLOWED_SORTS: ['question_id', 'created_at'],
  findAll: jest.fn(),
}));

const questionsRepository = require('../../src/repositories/questions.repository');
const questionsService = require('../../src/services/questions.service');

describe('Questions Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('uses default pagination and sorting values', async () => {
    questionsRepository.findAll.mockResolvedValue({
      rows: [{ question_id: 1, question_text: 'What is HTML?' }],
      count: 1,
    });

    const result = await questionsService.listQuestions({});

    expect(questionsRepository.findAll).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      search: '',
      sort: 'question_id',
      order: 'ASC',
    });

    expect(result.meta).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      pages: 1,
    });
  });

  test('accepts valid pagination and search values', async () => {
    questionsRepository.findAll.mockResolvedValue({
      rows: [],
      count: 12,
    });

    const result = await questionsService.listQuestions({
      page: '2',
      limit: '5',
      q: '  language  ',
      sort: 'created_at',
      order: 'desc',
    });

    expect(questionsRepository.findAll).toHaveBeenCalledWith({
      page: 2,
      limit: 5,
      search: 'language',
      sort: 'created_at',
      order: 'DESC',
    });

    expect(result.meta.pages).toBe(3);
  });

  test('rejects an invalid page', async () => {
    await expect(
      questionsService.listQuestions({ page: '0' })
    ).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_PAGE',
    });

    expect(questionsRepository.findAll).not.toHaveBeenCalled();
  });

  test('rejects an invalid limit', async () => {
    await expect(
      questionsService.listQuestions({ limit: '200' })
    ).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_LIMIT',
    });

    expect(questionsRepository.findAll).not.toHaveBeenCalled();
  });

  test('rejects an invalid sort field', async () => {
    await expect(
      questionsService.listQuestions({ sort: 'password' })
    ).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_SORT',
    });

    expect(questionsRepository.findAll).not.toHaveBeenCalled();
  });

  test('rejects an invalid sort order', async () => {
    await expect(
      questionsService.listQuestions({ order: 'RANDOM' })
    ).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_ORDER',
    });

    expect(questionsRepository.findAll).not.toHaveBeenCalled();
  });
});
