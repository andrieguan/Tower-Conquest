'use strict';

const { isPng, isJpeg } = require('../../src/utils/image-validation');

describe('cover image validation', () => {
  test('accepts a structurally valid PNG and rejects a truncated PNG', () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64');
    expect(isPng(png)).toBe(true);
    expect(isPng(png.subarray(0, 12))).toBe(false);
  });

  test('requires JPEG start, frame, scan, and end markers', () => {
    const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAH/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAEFAv/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8B/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwH/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAY/Av/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8h/9k=', 'base64');
    expect(isJpeg(jpeg)).toBe(true);
    expect(isJpeg(Buffer.from([0xff, 0xd8, 0xff, 0xd9]))).toBe(false);
    expect(isJpeg(Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x01, 0xff, 0xd9]))).toBe(false);
  });
});
