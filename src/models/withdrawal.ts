import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export enum WithdrawalStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export enum WalletType {
  CRYPTO = 'crypto',
  BANK = 'bank',
  E_WALLET = 'e_wallet',
}

export interface WithdrawalDoc extends Document {
  _id: IdLike;
  userId: IdLike;
  amount: number;
  status: WithdrawalStatus;
  conversionRate: number;
  walletInfo: {
    address: string;
    network?: string;
    type?: WalletType;
  };
  processedBy?: IdLike;
  processedAt?: Date;
  reason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const walletInfoSchema = new Schema(
  {
    address: {
      type: String,
      required: [true, 'Wallet address is required'],
      trim: true,
    },
    network: {
      type: String,
      trim: true,
    },
    type: {
      type: String,
      enum: Object.values(WalletType),
      trim: true,
    },
  },
  { _id: false }
);

const withdrawalSchema = new Schema<WithdrawalDoc>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
    },
    status: {
      type: String,
      enum: Object.values(WithdrawalStatus),
      default: WithdrawalStatus.PENDING,
      index: true,
    },
    conversionRate: {
      type: Number,
      required: [true, 'Conversion rate is required'],
      min: [0, 'Conversion rate must be greater than or equal to 0'],
    },
    walletInfo: {
      type: walletInfoSchema,
      required: [true, 'Wallet information is required'],
    },
    processedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    processedAt: {
      type: Date,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: [500, 'Reason cannot exceed 500 characters'],
    },
  },
  {
    timestamps: true,
  }
);

withdrawalSchema.index({ userId: 1, status: 1, createdAt: -1 });
withdrawalSchema.index({ status: 1, createdAt: -1 });

export const Withdrawal = mongoose.model<WithdrawalDoc>(
  'Withdrawal',
  withdrawalSchema
);
