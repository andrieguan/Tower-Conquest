
'use strict';

const { validationResult } = require('express-validator');
const { pageRules, sortRules } = require('../../src/validators/list.validator');

// Run the actual Express Validator rules against a mock request.
async function runRules(rules, query = {}) {
  const req = {
    query: { ...query },
    params: {},
    body: {},
    headers: {},
  };

  for (const rule of rules) {
    await rule.run(req);
  }

  return {
    req,
    errors: validationResult(req).array(),
  };
}

describe('List Validator', () => {
  describe('pageRules', () => {
    test('accepts valid page and limit values', async () => {
      const { req, errors } = await runRules(pageRules, {
        page: '2',
        limit: '20',
      });

      expect(errors).toHaveLength(0);
      expect(req.query.page).toBe(2);
      expect(req.query.limit).toBe(20);
    });

    test('accepts missing page and limit values', async () => {
      const { errors } = await runRules(pageRules);

      expect(errors).toHaveLength(0);
    });

    test('rejects a page below 1', async () => {
      const { errors } = await runRules(pageRules, {
        page: '0',
      });

      expect(errors.some((error) => error.path === 'page')).toBe(true);
    });

    test('rejects a non-integer page', async () => {
      const { errors } = await runRules(pageRules, {
        page: '1.5',
      });

      expect(errors.some((error) => error.path === 'page')).toBe(true);
    });

    test('rejects a limit below 1', async () => {
      const { errors } = await runRules(pageRules, {
        limit: '0',
      });

      expect(errors.some((error) => error.path === 'limit')).toBe(true);
    });

    test('rejects a limit above 50', async () => {
      const { errors } = await runRules(pageRules, {
        limit: '51',
      });

      expect(errors.some((error) => error.path === 'limit')).toBe(true);
    });
  });

  describe('sortRules', () => {
    const allowedColumns = ['created_at', 'username'];

    test('accepts an allowed sort column and ascending order', async () => {
      const { errors } = await runRules(
        sortRules(allowedColumns),
        {
          sort: 'created_at',
          order: 'asc',
        }
      );

      expect(errors).toHaveLength(0);
    });

    test('accepts descending order', async () => {
      const { errors } = await runRules(
        sortRules(allowedColumns),
        {
          sort: 'username',
          order: 'desc',
        }
      );

      expect(errors).toHaveLength(0);
    });

    test('accepts missing sort and order values', async () => {
      const { errors } = await runRules(sortRules(allowedColumns));

      expect(errors).toHaveLength(0);
    });

    test('rejects a column that is not allowed', async () => {
      const { errors } = await runRules(
        sortRules(allowedColumns),
        {
          sort: 'password_hash',
        }
      );

      expect(errors.some((error) => error.path === 'sort')).toBe(true);
    });

    test('rejects an invalid sort order', async () => {
      const { errors } = await runRules(
        sortRules(allowedColumns),
        {
          order: 'random',
        }
      );

      expect(errors.some((error) => error.path === 'order')).toBe(true);
    });
  });
});
