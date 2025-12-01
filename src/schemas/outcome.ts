import { z } from 'zod';

import { idParamsSchema } from './base';
import { paginationQuerySchema } from './base';

export const createOutcomeSchema = z.object({
  body: z.object({
    name: z
      .string()
      .min(1, 'Name is required')
      .max(50, 'Name cannot exceed 50 characters'),
  }),
});

export type CreateOutcomeInput = z.infer<typeof createOutcomeSchema>;

export const updateOutcomeSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Outcome ID is required'),
  }),
  body: z.object({
    name: z
      .string()
      .min(1, 'Name is required')
      .max(50, 'Name cannot exceed 50 characters')
      .optional(),
  }),
});

export type UpdateOutcomeInput = z.infer<typeof updateOutcomeSchema>;

export const listOutcomesSchema = z.object({
  query: paginationQuerySchema,
});

export type ListOutcomesInput = z.infer<typeof listOutcomesSchema>;

export const deleteOutcomeSchema = idParamsSchema;
export type DeleteOutcomeInput = z.infer<typeof deleteOutcomeSchema>;
