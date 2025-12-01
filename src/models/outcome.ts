import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export interface OutcomeDoc extends Document {
  _id: IdLike;
  name: string;
  logo: string;
  createdAt: Date;
  updatedAt: Date;
}

const outcomeSchema = new Schema<OutcomeDoc>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [50, 'Name cannot exceed 50 characters'],
      unique: [true, 'Name must be unique'],
    },
    logo: {
      type: String,
      trim: true,
      required: [true, 'Logo is required'],
      maxlength: [500, 'Logo URL cannot exceed 500 characters'],
    },
  },
  {
    timestamps: true,
  }
);

export const Outcome = mongoose.model<OutcomeDoc>('Outcome', outcomeSchema);
