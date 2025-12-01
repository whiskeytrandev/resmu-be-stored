import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export enum BetStatus {
  PENDING = 'pending',
  WON = 'won',
  LOST = 'lost',
  CANCELLED = 'cancelled',
  REFUNDED = 'refunded',
}

export interface BetDetailResult {
  outcomeId: IdLike;
  score: number;
}

export interface BetDetail {
  matchId: IdLike;
  result: BetDetailResult[];
}

export interface SpecificInsurance {
  enabled: boolean;
  protectedMatchId?: IdLike;
  used: boolean;
  cost: number;
}

export interface FullCoverageInsurance {
  enabled: boolean;
  used: boolean;
  cost: number;
}

export interface BetInsurance {
  specific: SpecificInsurance;
  fullCoverage: FullCoverageInsurance;
}

export interface BetDoc extends Document {
  _id: IdLike;
  userId: IdLike;
  matchGroupId: IdLike;
  details: BetDetail[];
  amount: number;
  reward: number;
  status: BetStatus;
  insurance?: BetInsurance;
  createdAt: Date;
  updatedAt: Date;
}

const betDetailResultSchema = new Schema<BetDetailResult>(
  {
    outcomeId: {
      type: Schema.Types.ObjectId,
      ref: 'Outcome',
      select: false,
      required: [true, 'Outcome ID is required'],
    },
    score: {
      type: Number,
      required: [true, 'Score is required'],
      min: [0, 'Score must be greater than or equal to 0'],
    },
  },
  {
    _id: false,
  }
);

const betDetailSchema = new Schema<BetDetail>(
  {
    matchId: {
      type: Schema.Types.ObjectId,
      ref: 'Match',
      select: false,
      required: [true, 'Match ID is required'],
    },
    result: {
      type: [betDetailResultSchema],
      required: [true, 'Result is required'],
    },
  },
  {
    _id: false,
  }
);

const specificInsuranceSchema = new Schema<SpecificInsurance>(
  {
    enabled: {
      type: Boolean,
      default: false,
    },
    protectedMatchId: {
      type: Schema.Types.ObjectId,
      ref: 'Match',
      select: false,
    },
    used: {
      type: Boolean,
      default: false,
    },
    cost: {
      type: Number,
      default: 0,
      min: [0, 'Insurance cost must be greater than or equal to 0'],
    },
  },
  {
    _id: false,
  }
);

const fullCoverageInsuranceSchema = new Schema<FullCoverageInsurance>(
  {
    enabled: {
      type: Boolean,
      default: false,
    },
    used: {
      type: Boolean,
      default: false,
    },
    cost: {
      type: Number,
      default: 0,
      min: [0, 'Insurance cost must be greater than or equal to 0'],
    },
  },
  {
    _id: false,
  }
);

const betInsuranceSchema = new Schema<BetInsurance>(
  {
    specific: {
      type: specificInsuranceSchema,
      default: () => ({
        enabled: false,
        used: false,
        cost: 0,
      }),
    },
    fullCoverage: {
      type: fullCoverageInsuranceSchema,
      default: () => ({
        enabled: false,
        used: false,
        cost: 0,
      }),
    },
  },
  {
    _id: false,
  }
);

const betSchema = new Schema<BetDoc>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
      select: false,
    },
    matchGroupId: {
      type: Schema.Types.ObjectId,
      ref: 'MatchGroup',
      required: [true, 'Match Group ID is required'],
      index: true,
      select: false,
    },
    details: {
      type: [betDetailSchema],
      required: [true, 'Details are required'],
    },
    amount: {
      type: Number,
      required: [true, 'Bet amount is required'],
      min: [0.01, 'Bet amount must be greater than 0'],
    },
    reward: {
      type: Number,
      default: 0,
      min: [0, 'Reward must be greater than or equal to 0'],
    },
    status: {
      type: String,
      enum: Object.values(BetStatus),
      default: BetStatus.PENDING,
    },
    insurance: {
      type: betInsuranceSchema,
      default: () => ({
        specific: {
          enabled: false,
          used: false,
          cost: 0,
        },
        fullCoverage: {
          enabled: false,
          used: false,
          cost: 0,
        },
      }),
    },
  },
  {
    timestamps: true,
  }
);

export const Bet = mongoose.model<BetDoc>('Bet', betSchema);
