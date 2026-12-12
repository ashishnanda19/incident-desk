import { describe, expect, test } from 'vitest';
import { fieldErrorsFromApi, parseTags, validateFields } from '../lib/validation';

const validValues = {
  title: 'Checkout returns 500',
  description: '',
  service: 'payments-api',
  severity: 'SEV2',
  reporter: 'ana',
  assignee: '',
  tags: 'db, deploy',
};

describe('parseTags', () => {
  test('trims, lowercases, removes empty values and duplicates', () => {
    expect(parseTags(' DB, db ,, Deploy ')).toEqual(['db', 'deploy']);
  });

  test('returns an empty list for empty input', () => {
    expect(parseTags('')).toEqual([]);
  });
});

describe('validateFields', () => {
  test('returns no errors for valid values', () => {
    expect(validateFields(validValues)).toEqual({});
  });

  test('mirrors the server rules for required fields and lengths', () => {
    const errors = validateFields({
      ...validValues,
      title: 'ab',
      service: '   ',
      reporter: '',
      severity: 'SEV9',
      description: 'x'.repeat(2001),
    });

    expect(errors).toEqual({
      title: 'Title must be at least 3 characters',
      service: 'Service is required',
      reporter: 'Reporter is required',
      severity: 'Severity must be one of SEV1, SEV2, SEV3, SEV4',
      description: 'Description must be at most 2000 characters',
    });
  });

  test('rejects too many or too long tags', () => {
    const manyTags = Array.from({ length: 11 }, (_, i) => `tag${i}`).join(',');
    expect(validateFields({ tags: manyTags }, ['tags']).tags).toBe('At most 10 tags are allowed');
    expect(validateFields({ tags: 'x'.repeat(31) }, ['tags']).tags).toBe(
      'Each tag must be at most 30 characters',
    );
  });

  test('only validates the requested fields', () => {
    expect(validateFields({ title: 'ok title' }, ['title'])).toEqual({});
  });
});

describe('fieldErrorsFromApi', () => {
  test('maps server details to a field -> message object', () => {
    const error = {
      details: [
        { field: 'title', message: 'Title is required' },
        { field: 'title', message: 'second message is ignored' },
        { field: null, message: 'form level' },
      ],
    };
    expect(fieldErrorsFromApi(error)).toEqual({ title: 'Title is required' });
  });
});
