import mongoose from 'mongoose';

import { Bet, BetDoc } from '../models/bet';
import { PaginatedResponse, PaginationOptions } from '../types';
import { IdLike } from '../types/like';
import { combineFilters, extractSortFromFilters } from '../utils/sort';

export interface ListBetsParams {
  userId: IdLike;
  paginationOptions: PaginationOptions;
}

class BetRepository {
  constructor() {}

  async findById(betId: string): Promise<BetDoc | null> {
    return Bet.findById(betId);
  }

  async createBet(
    betData: {
      userId: IdLike;
      matchGroupId: IdLike;
      details: Array<{
        matchId: IdLike;
        result: Array<{
          outcomeId: IdLike;
          score: number;
        }>;
      }>;
      amount: number;
      reward?: number;
      status?: string;
      insurance?: {
        specific: {
          enabled: boolean;
          protectedMatchId?: IdLike;
          used: boolean;
          cost: number;
        };
        fullCoverage: {
          enabled: boolean;
          used: boolean;
          cost: number;
        };
      };
    },
    session?: mongoose.ClientSession
  ): Promise<BetDoc> {
    const bet = new Bet(betData);
    await bet.save({ session });
    return bet;
  }

  async findByUserId(
    userId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<BetDoc[]> {
    return Bet.find({ userId }).session(session || null);
  }

  async listBetsByUserId(
    params: ListBetsParams
  ): Promise<PaginatedResponse<BetDoc>> {
    const { userId, paginationOptions } = params;
    const { page, limit } = paginationOptions;

    let filter: Record<string, unknown> = {
      userId,
    };

    filter = combineFilters(filter, paginationOptions);

    const sort = extractSortFromFilters(paginationOptions.filters);
    if (Object.keys(sort).length === 0) {
      sort.createdAt = -1;
    }

    const skip = (page - 1) * limit;

    const [items, totalItems] = await Promise.all([
      Bet.find(filter).sort(sort).skip(skip).limit(limit),
      Bet.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(totalItems / limit);

    return {
      items,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async findByMatchGroupId(
    matchIds: IdLike[],
    session?: mongoose.ClientSession
  ): Promise<BetDoc[]> {
    return Bet.find({
      'details.matchId': { $in: matchIds },
    }).session(session || null);
  }

  async findByUserIdAndMatchGroupId(
    userId: IdLike,
    matchGroupId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<BetDoc | null> {
    return Bet.findOne({
      userId,
      matchGroupId,
      status: { $in: ['pending', 'won', 'lost'] },
    }).session(session || null);
  }

  async updateBet(
    betId: IdLike,
    updateData: Partial<BetDoc>,
    session?: mongoose.ClientSession
  ): Promise<BetDoc | null> {
    const bet = await Bet.findById(betId).session(session || null);
    if (!bet) {
      return null;
    }

    Object.assign(bet, updateData);
    await bet.save({ session });
    return bet;
  }

  async getDailyPredictionScore(userId: IdLike, date: Date): Promise<number> {
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const bets = await Bet.find({
      userId,
      createdAt: {
        $gte: startOfDay,
        $lte: endOfDay,
      },
      status: { $in: ['won', 'lost'] },
    }).select('status');

    let score = 0;
    for (const bet of bets) {
      if (bet.status === 'won') {
        score += 1;
      } else if (bet.status === 'lost') {
        score -= 1;
      }
    }

    return score;
  }

  async getTotalPredictionScore(userId: IdLike): Promise<number> {
    const bets = await Bet.find({
      userId,
      status: { $in: ['won', 'lost'] },
    }).select('status');

    let score = 0;
    for (const bet of bets) {
      if (bet.status === 'won') {
        score += 1;
      } else if (bet.status === 'lost') {
        score -= 1;
      }
    }

    return score;
  }

  async findUsersByMatchId(matchId: string): Promise<
    Array<{
      userId: mongoose.Types.ObjectId;
      totalBetAmount: number;
      predictedScore:
        | Array<{
            outcomeId: mongoose.Types.ObjectId;
            score: number;
          }>
        | null
        | undefined;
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
    }>
  > {
    const matchObjectId = new mongoose.Types.ObjectId(matchId);

    return Bet.aggregate([
      {
        $match: {
          'details.matchId': matchObjectId,
        },
      },
      {
        $unwind: '$details',
      },
      {
        $match: {
          'details.matchId': matchObjectId,
        },
      },
      {
        $group: {
          _id: '$userId',
          totalBetAmount: { $sum: '$amount' },
          predictedScore: { $first: '$details.result' },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $unwind: '$user',
      },
      {
        $match: {
          'user.flags.isDeleted': false,
          'user.flags.isDisabled': false,
        },
      },
      {
        $project: {
          userId: '$_id',
          totalBetAmount: 1,
          predictedScore: {
            $ifNull: ['$predictedScore', []],
          },
          user: {
            _id: '$user._id',
            personalInfo: '$user.personalInfo',
          },
        },
      },
      {
        $sort: { totalBetAmount: -1 },
      },
    ]);
  }

  async findParticipantsByMatchGroupId(
    matchGroupId: string,
    limit: number
  ): Promise<{
    participants: Array<{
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
    totalCount: number;
  }> {
    const matchGroupObjectId = new mongoose.Types.ObjectId(matchGroupId);

    const result = await Bet.aggregate([
      {
        $match: {
          matchGroupId: matchGroupObjectId,
        },
      },
      {
        $group: {
          _id: '$userId',
          totalBetAmount: { $sum: '$amount' },
        },
      },
      {
        $facet: {
          participants: [
            {
              $lookup: {
                from: 'users',
                localField: '_id',
                foreignField: '_id',
                as: 'user',
              },
            },
            {
              $unwind: '$user',
            },
            {
              $match: {
                'user.flags.isDeleted': false,
                'user.flags.isDisabled': false,
              },
            },
            {
              $project: {
                userId: '$_id',
                totalBetAmount: 1,
                user: {
                  _id: '$user._id',
                  personalInfo: '$user.personalInfo',
                },
              },
            },
            {
              $sort: { totalBetAmount: -1 },
            },
            {
              $limit: limit,
            },
          ],
          totalCount: [
            {
              $count: 'count',
            },
          ],
        },
      },
      {
        $project: {
          participants: 1,
          totalCount: {
            $ifNull: [{ $arrayElemAt: ['$totalCount.count', 0] }, 0],
          },
        },
      },
    ]);

    const aggregatedResult = result[0] || { participants: [], totalCount: 0 };
    return {
      participants: aggregatedResult.participants,
      totalCount: aggregatedResult.totalCount,
    };
  }
}

export default BetRepository;
