import { TransactionDoc, TransactionMetadata } from '../models/transaction';
import { IdLike } from '../types/like';

export interface TransformedTransaction {
  id: IdLike;
  sender?: IdLike;
  receiver: IdLike;
  amount: number;
  type: string;
  metadata?: TransactionMetadata;
  createdAt?: Date;
  updatedAt?: Date;
}

export function transformTransaction(
  transaction: TransactionDoc,
  options?: {
    includeTimestamps?: boolean;
    includeMetadata?: boolean;
  }
): TransformedTransaction {
  const { includeTimestamps = false, includeMetadata = false } = options || {};

  const transformed: TransformedTransaction = {
    id: transaction._id,
    receiver: transaction.receiver,
    amount: transaction.amount,
    type: transaction.type,
  };

  if (transaction.sender) {
    transformed.sender = transaction.sender;
  }

  if (includeMetadata && transaction.metadata) {
    transformed.metadata = transaction.metadata;
  }

  if (includeTimestamps) {
    transformed.createdAt = transaction.createdAt;
    transformed.updatedAt = transaction.updatedAt;
  }

  return transformed;
}
