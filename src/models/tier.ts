import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export interface TierDoc extends Document {
  _id: IdLike;
  name: string;
  description?: string;
  order: number;
  referralCommission?: {
    hourlyPerReferree: number;
    specificInsurance: number;
    fullCoverageInsurance: number;
    bothInsurance: number;
    dailyLimit: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const referralCommissionSchema = new Schema(
  {
    hourlyPerReferree: {
      type: Number,
      min: [
        0,
        'Hourly per referree commission must be greater than or equal to 0',
      ],
      default: 0,
    },
    specificInsurance: {
      type: Number,
      min: [
        0,
        'Specific insurance commission must be greater than or equal to 0',
      ],
      default: 0,
    },
    fullCoverageInsurance: {
      type: Number,
      min: [
        0,
        'Full coverage insurance commission must be greater than or equal to 0',
      ],
      default: 0,
    },
    bothInsurance: {
      type: Number,
      min: [0, 'Both insurance commission must be greater than or equal to 0'],
      default: 0,
    },
    dailyLimit: {
      type: Number,
      min: [0, 'Daily commission limit must be greater than or equal to 0'],
      default: 0,
    },
  },
  { _id: false }
);

const tierSchema = new Schema<TierDoc>(
  {
    name: {
      type: String,
      required: [true, 'Tier name is required'],
      trim: true,
      index: true,
      unique: true,
      maxlength: [50, 'Tier name cannot exceed 50 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [200, 'Description cannot exceed 200 characters'],
    },

    order: {
      type: Number,
      required: [true, 'Order is required'],
      index: true,
      unique: true,
      min: [0, 'Order must be greater than or equal to 0'],
    },
    referralCommission: {
      type: referralCommissionSchema,
      required: false,
    },
  },
  {
    timestamps: true,
  }
);

export const Tier = mongoose.model<TierDoc>('Tier', tierSchema);
