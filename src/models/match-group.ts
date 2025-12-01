import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export enum MatchGroupStatus {
  SCHEDULED = 'scheduled',
  LIVE = 'live',
  FINISHED = 'finished',
  CANCELLED = 'cancelled',
  POSTPONED = 'postponed',
}

export interface MatchGroupMetadata {
  title?: string;
}
const matchGroupMetadataSchema = new Schema<MatchGroupMetadata>(
  {
    title: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

export interface MatchGroupReferralCommission {
  specificInsurance?: number;
  fullCoverageInsurance?: number;
  bothInsurance?: number;
}
const matchGroupReferralCommissionSchema =
  new Schema<MatchGroupReferralCommission>(
    {
      specificInsurance: {
        type: Number,
        min: [
          0,
          'Specific insurance commission must be greater than or equal to 0',
        ],
      },
      fullCoverageInsurance: {
        type: Number,
        min: [
          0,
          'Full coverage insurance commission must be greater than or equal to 0',
        ],
      },
      bothInsurance: {
        type: Number,
        min: [
          0,
          'Both insurance commission must be greater than or equal to 0',
        ],
      },
    },
    { _id: false }
  );

export interface MatchGroupDoc extends Document {
  _id: IdLike;
  startTime: Date;
  completedAt?: Date;
  status: MatchGroupStatus;
  metadata: MatchGroupMetadata;
  referralCommission?: MatchGroupReferralCommission;
  createdAt: Date;
  updatedAt: Date;
}
const matchGroupSchema = new Schema<MatchGroupDoc>(
  {
    startTime: {
      type: Date,
      required: [true, 'Start time is required'],
      index: true,
    },
    completedAt: {
      type: Date,
    },
    status: {
      type: String,
      enum: Object.values(MatchGroupStatus),
      default: MatchGroupStatus.SCHEDULED,
    },
    metadata: {
      type: matchGroupMetadataSchema,
      required: [true, 'Metadata are required'],
    },
    referralCommission: {
      type: matchGroupReferralCommissionSchema,
    },
  },
  {
    timestamps: true,
  }
);

matchGroupSchema.index({ startTime: 1, status: 1 });

export const MatchGroup = mongoose.model<MatchGroupDoc>(
  'MatchGroup',
  matchGroupSchema
);
