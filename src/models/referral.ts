import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export interface ReferralDoc extends Document {
  _id: IdLike;
  referrerId: IdLike;
  referreeId: IdLike;
  createdAt: Date;
  updatedAt: Date;
}

const referralSchema = new Schema<ReferralDoc>(
  {
    referrerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Referrer ID is required'],
      index: true,
      select: false,
    },
    referreeId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Referree ID is required'],
      index: true,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

export const Referral = mongoose.model<ReferralDoc>('Referral', referralSchema);
