import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export enum GroupSide {
  LEFT = 'Left',
  RIGHT = 'Right',
}

export interface GroupDoc extends Document {
  _id: IdLike;
  side: GroupSide;
  ownerId: IdLike;
  createdAt: Date;
  updatedAt: Date;
}

const groupSchema = new Schema<GroupDoc>(
  {
    side: {
      type: String,
      required: [true, 'Group side is required'],
      enum: Object.values(GroupSide),
      trim: true,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner ID is required'],
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

export const Group = mongoose.model<GroupDoc>('Group', groupSchema);
