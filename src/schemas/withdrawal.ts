import { z } from 'zod';

import { WalletType } from '../models/withdrawal';
import { paginationQuerySchema } from './base';

export const createWithdrawalSchema = z.object({
  body: z.object({
    amount: z
      .number()
      .positive('Amount must be greater than 0')
      .min(0.01, 'Amount must be at least 0.01'),
    walletInfo: z.object({
      address: z.string().min(1, 'Wallet address is required'),
      network: z.string().optional(),
      type: z.nativeEnum(WalletType).optional(),
    }),
  }),
});

export type CreateWithdrawalInput = z.infer<typeof createWithdrawalSchema>;

export const approveWithdrawalSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Withdrawal ID is required'),
  }),
});

export type ApproveWithdrawalInput = z.infer<typeof approveWithdrawalSchema>;

export const rejectWithdrawalSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Withdrawal ID is required'),
  }),
  body: z.object({
    reason: z
      .string()
      .max(500, 'Reason cannot exceed 500 characters')
      .optional(),
  }),
});

export type RejectWithdrawalInput = z.infer<typeof rejectWithdrawalSchema>;

export const listWithdrawalsSchema = z.object({
  query: paginationQuerySchema.extend({
    status: z.enum(['pending', 'approved', 'rejected']).optional(),
    userId: z.string().min(1).optional(),
  }),
});

export type ListWithdrawalsInput = z.infer<typeof listWithdrawalsSchema>;
