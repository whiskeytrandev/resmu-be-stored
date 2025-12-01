import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export enum MatchStatus {
  SCHEDULED = 'scheduled',
  LIVE = 'live',
  FINISHED = 'finished',
  CANCELLED = 'cancelled',
  POSTPONED = 'postponed',
}

export enum MatchOutcomeType {
  HOME = 'home',
  AWAY = 'away',
}

export interface MatchOutcomes {
  _id: IdLike;
  as: MatchOutcomeType;
  score: number;
}
const matchOutcomesSchema = new Schema<MatchOutcomes>(
  {
    _id: {
      type: Schema.Types.ObjectId,
      ref: 'Outcome',
      required: [true, 'Outcome ID is required'],
      select: false,
    },
    as: {
      type: String,
      enum: Object.values(MatchOutcomeType),
      required: [true, 'Outcome type is required'],
    },
    score: {
      type: Number,
      required: [true, 'Score is required'],
      min: [0, 'Score must be greater than or equal to 0'],
    },
  },
  { _id: false }
);

export interface MatchDoc extends Document {
  _id: IdLike;
  groupId: IdLike;
  startTime: Date;
  completedAt?: Date;
  status: MatchStatus;
  outcomes: MatchOutcomes[];
  createdAt: Date;
  updatedAt: Date;
}
const matchSchema = new Schema<MatchDoc>(
  {
    groupId: {
      type: Schema.Types.ObjectId,
      ref: 'MatchGroup',
      index: true,
      select: false,
      required: [true, 'Group ID is required'],
    },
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
      enum: Object.values(MatchStatus),
      default: MatchStatus.SCHEDULED,
    },
    outcomes: {
      type: [matchOutcomesSchema],
      required: [true, 'Outcomes are required'],
    },
  },
  {
    timestamps: true,
  }
);

export const Match = mongoose.model<MatchDoc>('Match', matchSchema);
