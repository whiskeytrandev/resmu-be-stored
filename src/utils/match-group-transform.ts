import mongoose from 'mongoose';

import { MatchGroupDoc, MatchGroupStatus } from '../models/match-group';
import { IdLike } from '../types/like';

export interface TransformedMatch {
  id: IdLike;
  groupId: IdLike;
  startTime: Date;
  completedAt?: Date;
  status: string;
  outcomes: Array<{
    outcomeId: IdLike;
    as: string;
    score: number;
    name: string;
    logo: string;
  }>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface TransformedMatchGroup {
  id: IdLike;
  startTime: Date;
  completedAt?: Date;
  status: MatchGroupStatus;
  metadata: {
    title: string;
  };
  matches?: TransformedMatch[];
  totalParticipantsCount?: number;
  participants?: TransformedMatchParticipant[];
  isPredicted?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export function transformMatch(
  match: {
    _id: mongoose.Types.ObjectId;
    groupId: mongoose.Types.ObjectId;
    startTime: Date;
    completedAt?: Date;
    status: string;
    outcomes: Array<{
      outcomeId: mongoose.Types.ObjectId;
      as: string;
      score: number;
      name: string;
      logo: string;
    }>;
    createdAt: Date;
    updatedAt: Date;
  },
  options?: {
    includeTimestamps?: boolean;
  }
): TransformedMatch {
  const { includeTimestamps = false } = options || {};

  const transformed: TransformedMatch = {
    id: match._id,
    groupId: match.groupId,
    startTime: match.startTime,
    status: match.status,
    outcomes: match.outcomes.map(outcome => ({
      outcomeId: outcome.outcomeId,
      as: outcome.as,
      score: outcome.score,
      name: outcome.name,
      logo: outcome.logo,
    })),
  };

  if (match.completedAt) {
    transformed.completedAt = match.completedAt;
  }

  if (includeTimestamps) {
    transformed.createdAt = match.createdAt;
    transformed.updatedAt = match.updatedAt;
  }

  return transformed;
}

export function transformMatchGroup(
  matchGroup: MatchGroupDoc,
  options?: {
    includeTimestamps?: boolean;
    matches?: Array<{
      _id: mongoose.Types.ObjectId;
      groupId: mongoose.Types.ObjectId;
      startTime: Date;
      completedAt?: Date;
      status: string;
      outcomes: Array<{
        outcomeId: mongoose.Types.ObjectId;
        as: string;
        score: number;
        name: string;
        logo: string;
      }>;
      createdAt: Date;
      updatedAt: Date;
    }>;
    participants?: Array<{
      userId: mongoose.Types.ObjectId;
      totalBetAmount: number;
      user: {
        _id: mongoose.Types.ObjectId;
        personalInfo: {
          firstName: string;
          lastName?: string;
          dateOfBirth: Date;
          avatar: string;
          updatedAt: Date;
        };
      };
    }>;
    totalParticipantsCount?: number;
    isPredicted?: boolean;
  }
): TransformedMatchGroup {
  const {
    includeTimestamps = false,
    matches,
    participants,
    totalParticipantsCount,
    isPredicted,
  } = options || {};

  const transformed: TransformedMatchGroup = {
    id: matchGroup._id,
    startTime: matchGroup.startTime,
    status: matchGroup.status,
    metadata: {
      title: matchGroup.metadata.title || '',
    },
  };

  if (matchGroup.completedAt) {
    transformed.completedAt = matchGroup.completedAt;
  }

  if (matches) {
    transformed.matches = matches.map(match => transformMatch(match));
  }

  if (totalParticipantsCount !== undefined) {
    transformed.totalParticipantsCount = totalParticipantsCount;
  }

  if (participants) {
    transformed.participants = participants.map(participant =>
      transformMatchParticipant(participant)
    );
  }

  if (isPredicted !== undefined) {
    transformed.isPredicted = isPredicted;
  }

  if (includeTimestamps) {
    transformed.createdAt = matchGroup.createdAt;
    transformed.updatedAt = matchGroup.updatedAt;
  }

  return transformed;
}

export interface TransformedMatchParticipant {
  userId: IdLike;
  personalInfo: {
    firstName: string;
    lastName?: string;
    dateOfBirth: Date;
    avatar: string;
    updatedAt: Date;
  };
  betInfo: {
    totalBetAmount: number;
    predictedScore?: {
      home: number;
      away: number;
    };
  };
}

export function transformMatchParticipant(participant: {
  userId: mongoose.Types.ObjectId;
  totalBetAmount: number;
  predictedScore?: {
    home: number;
    away: number;
  };
  user: {
    _id: mongoose.Types.ObjectId;
    personalInfo: {
      firstName: string;
      lastName?: string;
      dateOfBirth: Date;
      avatar: string;
      updatedAt: Date;
    };
  };
}): TransformedMatchParticipant {
  const betInfo: {
    totalBetAmount: number;
    predictedScore?: {
      home: number;
      away: number;
    };
  } = {
    totalBetAmount: participant.totalBetAmount,
  };

  if (participant.predictedScore) {
    betInfo.predictedScore = participant.predictedScore;
  }

  return {
    userId: participant.userId,
    personalInfo: {
      firstName: participant.user.personalInfo.firstName,
      lastName: participant.user.personalInfo.lastName,
      dateOfBirth: participant.user.personalInfo.dateOfBirth,
      avatar: participant.user.personalInfo.avatar,
      updatedAt: participant.user.personalInfo.updatedAt,
    },
    betInfo,
  };
}
