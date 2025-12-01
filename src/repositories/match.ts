import mongoose from 'mongoose';

import { Match, MatchDoc, MatchOutcomes, MatchStatus } from '../models/match';
import { IdLike } from '../types/like';

class MatchRepository {
  constructor() {}

  async findById(matchId: string): Promise<MatchDoc | null> {
    const matchObjectId = new mongoose.Types.ObjectId(matchId);
    const result = await Match.aggregate([
      {
        $match: { _id: matchObjectId },
      },
      {
        $project: {
          groupId: 1,
          startTime: 1,
          completedAt: 1,
          status: 1,
          createdAt: 1,
          updatedAt: 1,
          outcomes: {
            $map: {
              input: '$outcomes',
              as: 'outcome',
              in: {
                _id: '$$outcome._id',
                as: '$$outcome.as',
                score: '$$outcome.score',
              },
            },
          },
        },
      },
    ]);

    if (!result || result.length === 0) {
      return null;
    }

    return result[0] as MatchDoc;
  }

  async existsById(matchId: string): Promise<boolean> {
    const match = await Match.findOne({ _id: matchId }).select('_id').lean();
    return !!match;
  }

  async findByGroupId(
    groupId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<MatchDoc[]> {
    return Match.find({ groupId }).session(session || null);
  }

  async createMatch(
    matchData: {
      groupId: IdLike;
      startTime: Date;
      status: MatchStatus;
      outcomes: MatchOutcomes[];
    },
    session?: mongoose.ClientSession
  ): Promise<MatchDoc> {
    const match = new Match(matchData);
    await match.save({ session });
    return match;
  }

  async updateMatch(
    matchId: string,
    updateData: Partial<MatchDoc>,
    session?: mongoose.ClientSession
  ): Promise<MatchDoc | null> {
    const match = await Match.findById(matchId).session(session || null);
    if (!match) {
      return null;
    }

    Object.assign(match, updateData);
    await match.save({ session });
    return match;
  }

  async updateMatchesByGroupId(
    groupId: IdLike,
    filter: Record<string, unknown>,
    updateData: Record<string, unknown>,
    session?: mongoose.ClientSession
  ): Promise<void> {
    await Match.updateMany(
      { groupId, ...filter },
      { $set: updateData },
      { session }
    );
  }

  async findMatchesWithOutcomes(
    groupId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<
    Array<{
      _id: mongoose.Types.ObjectId;
      matchOutcomes: Array<{
        as: string;
        name: string;
        logo: string;
      }>;
    }>
  > {
    const groupObjectId =
      typeof groupId === 'string'
        ? new mongoose.Types.ObjectId(groupId)
        : groupId;

    const pipeline: mongoose.PipelineStage[] = [
      {
        $match: { groupId: groupObjectId },
      },
      {
        $unwind: '$outcomes',
      },
      {
        $lookup: {
          from: 'outcomes',
          localField: 'outcomes._id',
          foreignField: '_id',
          as: 'outcomeDetails',
        },
      },
      {
        $unwind: '$outcomeDetails',
      },
      {
        $group: {
          _id: '$_id',
          matchOutcomes: {
            $push: {
              as: '$outcomes.as',
              name: '$outcomeDetails.name',
              logo: '$outcomeDetails.logo',
            },
          },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ];

    if (session) {
      return Match.aggregate(pipeline).session(session);
    }

    return Match.aggregate(pipeline);
  }

  async findMatchesWithOutcomeDetails(groupId: IdLike): Promise<
    Array<{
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
    }>
  > {
    return Match.aggregate([
      {
        $match: { groupId },
      },
      {
        $unwind: '$outcomes',
      },
      {
        $lookup: {
          from: 'outcomes',
          localField: 'outcomes._id',
          foreignField: '_id',
          as: 'outcomeDetails',
        },
      },
      {
        $unwind: '$outcomeDetails',
      },
      {
        $group: {
          _id: '$_id',
          groupId: { $first: '$groupId' },
          startTime: { $first: '$startTime' },
          completedAt: { $first: '$completedAt' },
          status: { $first: '$status' },
          createdAt: { $first: '$createdAt' },
          updatedAt: { $first: '$updatedAt' },
          outcomes: {
            $push: {
              outcomeId: '$outcomes._id',
              as: '$outcomes.as',
              score: '$outcomes.score',
              name: '$outcomeDetails.name',
              logo: '$outcomeDetails.logo',
            },
          },
        },
      },
      {
        $sort: { startTime: 1 },
      },
    ]);
  }
}

export default MatchRepository;
