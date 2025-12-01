import { WalletType, WithdrawalDoc } from '../models/withdrawal';
import { IdLike } from '../types/like';

export interface TransformedWithdrawal {
  id: IdLike;
  userId: IdLike;
  amount: number;
  status: string;
  conversionRate: number;
  walletInfo: {
    address: string;
    network?: string;
    type?: WalletType;
  };
  processedBy?: IdLike;
  processedAt?: Date;
  reason?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export function transformWithdrawal(
  withdrawal: WithdrawalDoc,
  options?: {
    includeTimestamps?: boolean;
  }
): TransformedWithdrawal {
  const { includeTimestamps = false } = options || {};

  const transformed: TransformedWithdrawal = {
    id: withdrawal._id,
    userId: withdrawal.userId,
    amount: withdrawal.amount,
    status: withdrawal.status,
    conversionRate: withdrawal.conversionRate,
    walletInfo: withdrawal.walletInfo,
  };

  if (withdrawal.processedBy) {
    transformed.processedBy = withdrawal.processedBy;
  }

  if (withdrawal.processedAt) {
    transformed.processedAt = withdrawal.processedAt;
  }

  if (withdrawal.reason) {
    transformed.reason = withdrawal.reason;
  }

  if (includeTimestamps) {
    transformed.createdAt = withdrawal.createdAt;
    transformed.updatedAt = withdrawal.updatedAt;
  }

  return transformed;
}
