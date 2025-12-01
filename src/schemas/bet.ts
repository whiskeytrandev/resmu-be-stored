import { z } from 'zod';

import { paginationQuerySchema } from './base';

const betDetailResultSchema = z.object({
  outcomeId: z.string().min(1, 'Outcome ID is required'),
  score: z.number().int().min(0, 'Score must be greater than or equal to 0'),
});

const betDetailSchema = z.object({
  matchId: z.string().min(1, 'Match ID is required'),
  result: z
    .array(betDetailResultSchema)
    .min(1, 'At least one result is required'),
});

const specificInsuranceSchema = z
  .object({
    enabled: z.boolean().default(false),
    protectedMatchId: z
      .string()
      .min(1, 'Protected Match ID is required')
      .optional(),
  })
  .refine(data => !data.enabled || data.protectedMatchId, {
    message:
      'Protected Match ID is required when specific insurance is enabled',
  });

const fullCoverageInsuranceSchema = z.object({
  enabled: z.boolean().default(false),
});

const insuranceSchema = z.object({
  specific: specificInsuranceSchema.optional(),
  fullCoverage: fullCoverageInsuranceSchema.optional(),
});

export const createBetSchema = z.object({
  body: z.object({
    matchGroupId: z.string().min(1, 'Match Group ID is required'),
    amount: z
      .number()
      .positive('Bet amount must be greater than 0')
      .min(0.01, 'Bet amount must be at least 0.01'),
    predictions: z.array(betDetailSchema).optional(),
    insurance: insuranceSchema.optional(),
  }),
});

export type CreateBetInput = z.infer<typeof createBetSchema>;

export const listBetsSchema = z.object({
  query: paginationQuerySchema,
});

export type ListBetsInput = z.infer<typeof listBetsSchema>;
