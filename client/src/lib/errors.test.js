import { describe, expect, it } from 'vitest';
import { ApiError, getFieldErrors } from './errors.js';

describe('getFieldErrors', () => {
  it('maps validation details to field messages', () => {
    const error = new ApiError({
      message: 'One or more request fields are invalid.',
      code: 'VALIDATION_ERROR',
      details: [
        { field: 'url', message: 'URL must be a valid HTTP or HTTPS URL' },
        { field: 'name', message: 'String must contain at least 2 character(s)' },
      ],
    });

    expect(getFieldErrors(error)).toEqual({
      url: 'URL must be a valid HTTP or HTTPS URL',
      name: 'String must contain at least 2 character(s)',
    });
  });

  it('returns an empty object when details are missing or not an array', () => {
    expect(getFieldErrors(null)).toEqual({});
    expect(getFieldErrors({ details: null })).toEqual({});
    expect(getFieldErrors({ details: 'nope' })).toEqual({});
  });

  it('provides a fallback message for details without a message', () => {
    expect(getFieldErrors({ details: [{ field: 'intervalSec' }] })).toEqual({
      intervalSec: 'This field is invalid.',
    });
  });
});
