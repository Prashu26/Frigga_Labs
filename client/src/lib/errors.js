export class ApiError extends Error {
  constructor({ message, code = 'UNKNOWN_ERROR', details = null, status = 0 }) {
    super(message);

    this.name = 'ApiError';
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

export function getFieldErrors(error) {
  if (!error || !Array.isArray(error.details)) {
    return {};
  }

  return error.details.reduce((fields, detail) => {
    if (detail && typeof detail === 'object' && detail.field) {
      fields[detail.field] = detail.message || 'This field is invalid.';
    }

    return fields;
  }, {});
}
