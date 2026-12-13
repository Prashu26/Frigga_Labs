import { z } from 'zod';

export function objectIdSchema(label = 'ID') {
  return z
    .string()
    .trim()
    .regex(/^[a-f\d]{24}$/i, `${label} must be a valid 24-character MongoDB identifier`);
}

export const paginationFields = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
