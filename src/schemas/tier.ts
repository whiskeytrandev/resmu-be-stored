import { z } from 'zod';

import { paginationQuerySchema } from './base';

export const listTiersSchema = z.object({
  query: paginationQuerySchema,
});

export type ListTiersInput = z.infer<typeof listTiersSchema>;

export const updateTierSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Tier ID is required'),
  }),
  body: z.object({
    name: z
      .string()
      .min(1, 'Name is required')
      .max(50, 'Name cannot exceed 50 characters')
      .optional(),
    description: z
      .string()
      .max(200, 'Description cannot exceed 200 characters')
      .optional(),
    referralCommission: z
      .object({
        hourlyPerReferree: z
          .number()
          .min(0, 'Hourly per referree must be greater than or equal to 0')
          .optional(),
        specificInsurance: z
          .number()
          .min(0, 'Specific insurance must be greater than or equal to 0')
          .optional(),
        fullCoverageInsurance: z
          .number()
          .min(0, 'Full coverage insurance must be greater than or equal to 0')
          .optional(),
        bothInsurance: z
          .number()
          .min(0, 'Both insurance must be greater than or equal to 0')
          .optional(),
        dailyLimit: z
          .number()
          .min(0, 'Daily limit must be greater than or equal to 0')
          .optional(),
      })
      .optional(),
  }),
});

export type UpdateTierInput = z.infer<typeof updateTierSchema>;
