import { z } from 'zod';

export const transferSchema = z.object({
  body: z.object({
    receiverId: z.string().min(1, 'Receiver ID is required'),
    amount: z
      .number()
      .positive('Amount must be greater than 0')
      .min(0.01, 'Amount must be at least 0.01'),
    description: z.string().optional(),
  }),
});

export type TransferInput = z.infer<typeof transferSchema>;

export const getTransactionStatisticsSchema = z
  .object({
    query: z.object({
      startDate: z
        .string()
        .datetime('Invalid startDate format. Use ISO 8601 format')
        .transform(val => new Date(val)),
      endDate: z
        .string()
        .datetime('Invalid endDate format. Use ISO 8601 format')
        .transform(val => new Date(val)),
      breakdown: z
        .enum(['daily', 'weekly', 'monthly'])
        .optional()
        .describe('Breakdown period: daily, weekly, or monthly'),
    }),
  })
  .refine(data => data.query.endDate >= data.query.startDate, {
    message: 'End date must be greater than or equal to start date',
    path: ['query', 'endDate'],
  });
export type GetTransactionStatisticsInput = z.infer<
  typeof getTransactionStatisticsSchema
>;
