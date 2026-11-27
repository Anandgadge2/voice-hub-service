import { z } from 'zod';

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{6,14}$/, 'Phone must be in E.164 format (e.g. +919876543210)')
  .refine(
    (val) => !val.startsWith('+91') || /^\+91[6-9]\d{9}$/.test(val),
    'Indian numbers (+91) must have exactly 10 digits starting with 6-9'
  );
