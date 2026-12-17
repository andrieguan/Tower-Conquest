
'use strict';

const { app, request } = require('../setup/helpers');

describe('Questions API', () => {
  test('should return the public question list', async () => {
    const res = await request(app)
      .get('/api/v1/questions');

    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta).toBeDefined();
  });

  test('should not expose correct answers', async () => {
    const res = await request(app)
      .get('/api/v1/questions');

    expect(res.status).toBe(200);

    res.body.data.forEach((question) => {
      expect(question.correct_answer_index).toBeUndefined();
    });
  });

  test('should support pagination', async () => {
    const res = await request(app)
      .get('/api/v1/questions?page=1&limit=2');

    expect(res.status).toBe(200);
    expect(res.body.meta.page).toBe(1);
    expect(res.body.meta.limit).toBe(2);
    expect(res.body.data.length).toBeLessThanOrEqual(2);
  });

  test('should support searching questions', async () => {
    const res = await request(app)
      .get('/api/v1/questions?q=HTML');

    expect(res.status).toBe(200);

    res.body.data.forEach((question) => {
      expect(question.question_text.toLowerCase()).toContain('html');
    });
  });

  test('should support sorting questions', async () => {
    const res = await request(app)
      .get('/api/v1/questions?sort=question_id&order=DESC');

    expect(res.status).toBe(200);

    const ids = res.body.data.map((question) => question.question_id);
    const sortedIds = [...ids].sort((a, b) => b - a);

    expect(ids).toEqual(sortedIds);
  });

  test('should reject an invalid page', async () => {
    const res = await request(app)
      .get('/api/v1/questions?page=0');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PAGE');
  });

  test('should reject an invalid limit', async () => {
    const res = await request(app)
      .get('/api/v1/questions?limit=200');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_LIMIT');
  });

  test('should reject an invalid sort field', async () => {
    const res = await request(app)
      .get('/api/v1/questions?sort=password');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_SORT');
  });

  test('should reject an invalid sort order', async () => {
    const res = await request(app)
      .get('/api/v1/questions?order=RANDOM');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ORDER');
  });
});
