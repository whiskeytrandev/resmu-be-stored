import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export enum TransactionType {
  DEPOSIT = 'deposit',
  WITHDRAWAL = 'withdrawal',
  DEBIT = 'debit',
  REWARD = 'reward',
  REFUND = 'refund',
  REFERRAL_BONUS = 'referral_bonus',
  COMMISSION = 'commission',
  TRANSFER_OUT = 'transfer_out',
  TRANSFER_IN = 'transfer_in',
}

export interface TransactionMetadata {
  description?: string;
}

const transactionMetadataSchema = new Schema<TransactionMetadata>(
  {
    description: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

export interface TransactionDoc extends Document {
  _id: IdLike;
  receiver: IdLike; // User receiving the transaction
  sender?: IdLike; // User sending the transaction (optional for system transactions)
  amount: number;
  metadata: TransactionMetadata;
  type: TransactionType;
  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<TransactionDoc>(
  {
    receiver: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    sender: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      validate: {
        validator: function (v: number) {
          return v !== 0;
        },
        message: 'Amount cannot be zero',
      },
    },
    metadata: {
      type: transactionMetadataSchema,
      select: false,
    },
    type: {
      type: String,
      enum: Object.values(TransactionType),
      required: [true, 'Transaction type is required'],
    },
  },
  {
    timestamps: true,
  }
);

export const Transaction = mongoose.model<TransactionDoc>(
  'Transaction',
  transactionSchema
);
