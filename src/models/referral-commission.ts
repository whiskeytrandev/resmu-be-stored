import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export enum ReferralCommissionType {
  HOURLY_PER_REFERREE = 'hourly_per_referree',
  SPECIFIC_INSURANCE = 'specific_insurance',
  FULL_COVERAGE_INSURANCE = 'full_coverage_insurance',
  BOTH_INSURANCE = 'both_insurance',
}

export enum ReferralCommissionStatus {
  PENDING = 'pending',
  PROCESSED = 'processed',
}

export interface ReferralCommissionDoc extends Document {
  _id: IdLike;
  referrerId: IdLike;
  referreeId?: IdLike;
  betId?: IdLike;
  matchGroupId?: IdLike;
  amount: number;
  type: ReferralCommissionType;
  hour: Date;
  date: Date;
  status: ReferralCommissionStatus;
  processedAt?: Date;
  metadata?: {
    description?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const referralCommissionMetadataSchema = new Schema(
  {
    description: {
      type: String,
      trim: true,
    },
  },
  { _id: false }
);

const referralCommissionSchema = new Schema<ReferralCommissionDoc>(
  {
    referrerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Referrer ID is required'],
      index: true,
    },
    referreeId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    betId: {
      type: Schema.Types.ObjectId,
      ref: 'Bet',
      index: true,
    },
    matchGroupId: {
      type: Schema.Types.ObjectId,
      ref: 'MatchGroup',
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0, 'Amount must be greater than or equal to 0'],
    },
    type: {
      type: String,
      enum: Object.values(ReferralCommissionType),
      required: [true, 'Type is required'],
      index: true,
    },
    hour: {
      type: Date,
      required: [true, 'Hour is required'],
      index: true,
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(ReferralCommissionStatus),
      default: ReferralCommissionStatus.PENDING,
      index: true,
    },
    processedAt: {
      type: Date,
    },
    metadata: {
      type: referralCommissionMetadataSchema,
    },
  },
  {
    timestamps: true,
  }
);

referralCommissionSchema.index({ referrerId: 1, date: 1, status: 1 });
referralCommissionSchema.index({ referrerId: 1, hour: 1 });
referralCommissionSchema.index({ date: 1, status: 1 });
referralCommissionSchema.index({
  referrerId: 1,
  referreeId: 1,
  hour: 1,
  type: 1,
});

export const ReferralCommission = mongoose.model<ReferralCommissionDoc>(
  'ReferralCommission',
  referralCommissionSchema
);
