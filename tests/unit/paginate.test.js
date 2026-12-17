
'use strict';

const { toOffset, envelope } = require('../../src/utils/paginate');

describe('Pagination Utility', () => {
  describe('toOffset()', () => {
    test('uses default page and limit', () => {
      expect(toOffset({})).toEqual({
        limit: 10,
        offset: 0,
      });
    });

    test('calculates offset for the first page', () => {
      expect(toOffset({ page: 1, limit: 10 })).toEqual({
        limit: 10,
        offset: 0,
      });
    });

    test('calculates offset for later pages', () => {
      expect(toOffset({ page: 3, limit: 10 })).toEqual({
        limit: 10,
        offset: 20,
      });
    });
  });

  describe('envelope()', () => {
    test('returns data and pagination metadata', () => {
      const rows = [{ id: 1 }, { id: 2 }];

      expect(envelope(rows, 23, { page: 2, limit: 10 })).toEqual({
        data: rows,
        meta: {
          page: 2,
          limit: 10,
          total: 23,
          pages: 3,
        },
      });
    });

    test('uses default page and limit', () => {
      expect(envelope([], 15, {})).toEqual({
        data: [],
        meta: {
          page: 1,
          limit: 10,
          total: 15,
          pages: 2,
        },
      });
    });

    test('returns zero pages when there are no records', () => {
      expect(envelope([], 0, { page: 1, limit: 10 })).toEqual({
        data: [],
        meta: {
          page: 1,
          limit: 10,
          total: 0,
          pages: 0,
        },
      });
    });
  });
});
