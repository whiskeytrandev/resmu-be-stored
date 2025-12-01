import { z } from 'zod';

import { validateDateOfBirth } from '../utils/validator';
import { paginationQuerySchema } from './base';

export const createUserSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email format'),
    firstName: z.string().min(1, 'First name is required'),
    lastName: z.string().optional(),
    groupId: z.string().optional(),
  }),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const listUsersSchema = z.object({
  query: paginationQuerySchema,
});
export type ListUsersInput = z.infer<typeof listUsersSchema>;

export const updateUserSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'User ID is required'),
  }),
  body: z.object({
    firstName: z.string().min(1, 'First name is required').optional(),
    lastName: z.string().optional(),
    dateOfBirth: z
      .string()
      .refine(
        validateDateOfBirth,
        'Date of birth must be at least 16 years old'
      )
      .optional(),
  }),
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const deleteUserSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'User ID is required'),
  }),
});
export type DeleteUserInput = z.infer<typeof deleteUserSchema>;

export const getUserSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'User ID is required'),
  }),
});
export type GetUserInput = z.infer<typeof getUserSchema>;

export const getUserStatisticsSchema = z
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
export type GetUserStatisticsInput = z.infer<typeof getUserStatisticsSchema>;

export const getDailyStatisticsSchema = z.object({});
export type GetDailyStatisticsInput = z.infer<typeof getDailyStatisticsSchema>;

export const getUserRevenueStatisticsSchema = z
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
export type GetUserRevenueStatisticsInput = z.infer<
  typeof getUserRevenueStatisticsSchema
>;

export const getReferreeCommissionStatisticsSchema = z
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
export type GetReferreeCommissionStatisticsInput = z.infer<
  typeof getReferreeCommissionStatisticsSchema
>;

export const getReferreeStatisticsSchema = z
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
export type GetReferreeStatisticsInput = z.infer<
  typeof getReferreeStatisticsSchema
>;
