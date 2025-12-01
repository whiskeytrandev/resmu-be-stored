import mongoose from 'mongoose';

import { GroupSide } from '../models/group';
import {
  ReferralCommission,
  ReferralCommissionDoc,
  ReferralCommissionStatus,
  ReferralCommissionType,
} from '../models/referral-commission';
import { IdLike } from '../types/like';

export interface CreateReferralCommissionParams {
  referrerId: IdLike;
  referreeId?: IdLike;
  betId?: IdLike;
  matchGroupId?: IdLike;
  amount: number;
  type: ReferralCommissionType;
  hour: Date;
  date: Date;
  metadata?: {
    description?: string;
  };
}

export interface GetDailyCommissionParams {
  referrerId: IdLike;
  date: Date;
}

export interface GetHourlyCommissionParams {
  referrerId: IdLike;
  referreeId?: IdLike;
  hour: Date;
  type?: ReferralCommissionType;
}

class ReferralCommissionRepository {
  constructor() {}

  async create(
    params: CreateReferralCommissionParams,
    session?: mongoose.ClientSession
  ): Promise<ReferralCommissionDoc> {
    const commission = new ReferralCommission(params);
    await commission.save({ session });
    return commission;
  }

  async getDailyTotal(params: GetDailyCommissionParams): Promise<number> {
    const { referrerId, date } = params;

    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const result = await ReferralCommission.aggregate([
      {
        $match: {
          referrerId: new mongoose.Types.ObjectId(referrerId),
          date: {
            $gte: startOfDay,
            $lte: endOfDay,
          },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);

    return result.length > 0 ? result[0].total : 0;
  }

  async getDailyCount(params: GetDailyCommissionParams): Promise<number> {
    const { referrerId, date } = params;

    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const count = await ReferralCommission.countDocuments({
      referrerId: new mongoose.Types.ObjectId(referrerId),
      date: {
        $gte: startOfDay,
        $lte: endOfDay,
      },
    });

    return count;
  }

  async getTotalCount(referrerId: IdLike): Promise<number> {
    const count = await ReferralCommission.countDocuments({
      referrerId: new mongoose.Types.ObjectId(referrerId),
    });

    return count;
  }

  async getTotalAmount(referrerId: IdLike): Promise<number> {
    const result = await ReferralCommission.aggregate([
      {
        $match: {
          referrerId: new mongoose.Types.ObjectId(referrerId),
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);

    return result.length > 0 ? result[0].total : 0;
  }

  async getPendingCommissionsByDate(
    date: Date
  ): Promise<ReferralCommissionDoc[]> {
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    return ReferralCommission.find({
      date: {
        $gte: startOfDay,
        $lte: endOfDay,
      },
      status: ReferralCommissionStatus.PENDING,
    }).sort({ referrerId: 1, createdAt: 1 });
  }

  async getPendingCommissionsByReferrer(
    referrerId: IdLike
  ): Promise<ReferralCommissionDoc[]> {
    return ReferralCommission.find({
      referrerId,
      status: ReferralCommissionStatus.PENDING,
    }).sort({ date: 1, createdAt: 1 });
  }

  async checkHourlyCommissionExists(
    params: GetHourlyCommissionParams
  ): Promise<boolean> {
    const { referrerId, referreeId, hour, type } = params;

    const startOfHour = new Date(hour);
    startOfHour.setUTCMinutes(0, 0, 0);

    const endOfHour = new Date(hour);
    endOfHour.setUTCMinutes(59, 59, 999);

    const query: Record<string, unknown> = {
      referrerId: new mongoose.Types.ObjectId(referrerId),
      hour: {
        $gte: startOfHour,
        $lte: endOfHour,
      },
    };

    if (referreeId) {
      query.referreeId = new mongoose.Types.ObjectId(referreeId);
    }

    if (type) {
      query.type = type;
    }

    const count = await ReferralCommission.countDocuments(query);
    return count > 0;
  }

  async checkBetCommissionExists(betId: IdLike, hour: Date): Promise<boolean> {
    const startOfHour = new Date(hour);
    startOfHour.setUTCMinutes(0, 0, 0);

    const endOfHour = new Date(hour);
    endOfHour.setUTCMinutes(59, 59, 999);

    const count = await ReferralCommission.countDocuments({
      betId: new mongoose.Types.ObjectId(betId),
      hour: {
        $gte: startOfHour,
        $lte: endOfHour,
      },
    });

    return count > 0;
  }

  async markAsProcessed(
    commissionIds: IdLike[],
    session?: mongoose.ClientSession
  ): Promise<void> {
    await ReferralCommission.updateMany(
      {
        _id: { $in: commissionIds },
      },
      {
        $set: {
          status: ReferralCommissionStatus.PROCESSED,
          processedAt: new Date(),
        },
      },
      { session }
    );
  }

  async getByReferrerAndDateRange(
    referrerId: IdLike,
    startDate: Date,
    endDate: Date
  ): Promise<ReferralCommissionDoc[]> {
    return ReferralCommission.find({
      referrerId,
      date: {
        $gte: startDate,
        $lte: endDate,
      },
    }).sort({ date: 1, hour: 1 });
  }

  async getReferreeCommissionStatistics(
    params: GetReferreeCommissionStatisticsParams
  ): Promise<ReferreeCommissionStatistic[]> {
    const { referrerId, startDate, endDate, breakdown } = params;

    const referrerObjectId = new mongoose.Types.ObjectId(referrerId);

    const startOfStartDate = new Date(startDate);
    startOfStartDate.setUTCHours(0, 0, 0, 0);

    const endOfEndDate = new Date(endDate);
    endOfEndDate.setUTCHours(23, 59, 59, 999);

    let dateGroupFormat: Record<string, unknown>;

    switch (breakdown) {
      case 'daily':
        dateGroupFormat = {
          year: { $year: '$date' },
          month: { $month: '$date' },
          day: { $dayOfMonth: '$date' },
        };
        break;
      case 'weekly':
        dateGroupFormat = {
          year: { $year: '$date' },
          week: { $week: '$date' },
        };
        break;
      case 'monthly':
        dateGroupFormat = {
          year: { $year: '$date' },
          month: { $month: '$date' },
        };
        break;
      default:
        dateGroupFormat = {
          year: { $year: '$date' },
          month: { $month: '$date' },
          day: { $dayOfMonth: '$date' },
        };
    }

    const pipeline = [
      {
        $match: {
          status: ReferralCommissionStatus.PROCESSED,
          date: {
            $gte: startOfStartDate,
            $lte: endOfEndDate,
          },
          referreeId: { $exists: true, $ne: null },
        },
      },
      {
        $lookup: {
          from: 'referrals',
          let: { referreeId: '$referreeId' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$referreeId', '$$referreeId'] },
                    { $eq: ['$referrerId', referrerObjectId] },
                  ],
                },
              },
            },
          ],
          as: 'referral',
        },
      },
      {
        $match: {
          referral: { $ne: [] },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'referreeId',
          foreignField: '_id',
          as: 'referree',
        },
      },
      {
        $unwind: {
          path: '$referree',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: 'groups',
          localField: 'referree.groupId',
          foreignField: '_id',
          as: 'group',
        },
      },
      {
        $unwind: {
          path: '$group',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          side: {
            $cond: {
              if: { $eq: ['$group.side', GroupSide.LEFT] },
              then: 'LEFT',
              else: {
                $cond: {
                  if: { $eq: ['$group.side', GroupSide.RIGHT] },
                  then: 'RIGHT',
                  else: 'PENDING',
                },
              },
            },
          },
        },
      },
      {
        $group: {
          _id: {
            ...dateGroupFormat,
            side: '$side',
          },
          totalAmount: { $sum: '$amount' },
          firstDate: { $min: '$date' },
        },
      },
      {
        $group: {
          _id: dateGroupFormat,
          firstDate: { $min: '$firstDate' },
          left: {
            $sum: {
              $cond: [{ $eq: ['$_id.side', 'LEFT'] }, '$totalAmount', 0],
            },
          },
          right: {
            $sum: {
              $cond: [{ $eq: ['$_id.side', 'RIGHT'] }, '$totalAmount', 0],
            },
          },
          pending: {
            $sum: {
              $cond: [{ $eq: ['$_id.side', 'PENDING'] }, '$totalAmount', 0],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          period:
            breakdown === 'weekly'
              ? {
                  $concat: [
                    { $toString: { $year: '$firstDate' } },
                    '-W',
                    {
                      $toString: {
                        $cond: {
                          if: { $lt: [{ $week: '$firstDate' }, 10] },
                          then: {
                            $concat: [
                              '0',
                              { $toString: { $week: '$firstDate' } },
                            ],
                          },
                          else: { $toString: { $week: '$firstDate' } },
                        },
                      },
                    },
                  ],
                }
              : breakdown === 'monthly'
                ? {
                    $dateToString: {
                      format: '%Y-%m',
                      date: '$firstDate',
                    },
                  }
                : {
                    $dateToString: {
                      format: '%Y-%m-%d',
                      date: '$firstDate',
                    },
                  },
          totalLeftEarned: '$left',
          totalRightEarned: '$right',
          totalPendingEarned: '$pending',
          date: '$firstDate',
        },
      },
      {
        $sort: { date: 1 as 1 | -1 },
      },
    ];

    const results = await ReferralCommission.aggregate(pipeline);

    return results.map(result => ({
      period: result.period,
      totalLeftEarned: result.totalLeftEarned,
      totalRightEarned: result.totalRightEarned,
      totalPendingEarned: result.totalPendingEarned,
      date: result.date,
    }));
  }
}

export interface GetReferreeCommissionStatisticsParams {
  referrerId: string;
  startDate: Date;
  endDate: Date;
  breakdown?: 'daily' | 'weekly' | 'monthly';
}

export interface ReferreeCommissionStatistic {
  period: string;
  totalLeftEarned: number;
  totalRightEarned: number;
  totalPendingEarned: number;
  date: Date;
}

export default ReferralCommissionRepository;
