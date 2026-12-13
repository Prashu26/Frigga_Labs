import { z } from 'zod';

const nameSchema = z
  .string()
  .trim()
  .min(2, 'Name must contain at least 2 characters')
  .max(80, 'Name must contain at most 80 characters');

const emailSchema = z
  .string()
  .trim()
  .email('Enter a valid email address')
  .max(254, 'Email must contain at most 254 characters')
  .transform((value) => value.toLowerCase());

const passwordSchema = z
  .string()
  .min(8, 'Password must contain at least 8 characters')
  .max(72, 'Password must contain at most 72 characters')
  .refine(
    (value) => Buffer.byteLength(value, 'utf8') <= 72,
    'Password must contain at most 72 bytes',
  );

export const registerSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required').max(72, 'Password is too long'),
  })
  .strict();
