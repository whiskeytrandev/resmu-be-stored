import mongoose from 'mongoose';

import { Transaction } from '../models/transaction';

export interface GetTransactionStatisticsParams {
  startDate: Date;
  endDate: Date;
  breakdown?: 'daily' | 'weekly' | 'monthly';
}

export interface TransactionStatistic {
  period: string;
  count: number;
  date: Date;
}

export interface GetUserRevenueStatisticsParams {
  userId: string;
  startDate: Date;
  endDate: Date;
  breakdown?: 'daily' | 'weekly' | 'monthly';
}

export interface UserRevenueStatistic {
  period: string;
  revenue: number;
  date: Date;
}

class TransactionRepository {
  constructor() {}

  async getTransactionStatistics(
    params: GetTransactionStatisticsParams
  ): Promise<TransactionStatistic[]> {
    const { startDate, endDate, breakdown } = params;

    const startOfStartDate = new Date(startDate);
    startOfStartDate.setUTCHours(0, 0, 0, 0);

    const endOfEndDate = new Date(endDate);
    endOfEndDate.setUTCHours(23, 59, 59, 999);

    let dateGroupFormat: Record<string, unknown>;

    switch (breakdown) {
      case 'daily':
        dateGroupFormat = {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' },
        };
        break;
      case 'weekly':
        dateGroupFormat = {
          year: { $year: '$createdAt' },
          week: { $week: '$createdAt' },
        };
        break;
      case 'monthly':
        dateGroupFormat = {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
        };
        break;
      default:
        dateGroupFormat = {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' },
        };
    }

    const pipeline = [
      {
        $match: {
          createdAt: {
            $gte: startOfStartDate,
            $lte: endOfEndDate,
          },
        },
      },
      {
        $group: {
          _id: dateGroupFormat,
          count: { $sum: 1 },
          firstDate: { $min: '$createdAt' },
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
          count: 1,
          date: '$firstDate',
        },
      },
      {
        $sort: { date: 1 as 1 | -1 },
      },
    ];

    const results = await Transaction.aggregate(pipeline);

    return results.map(result => ({
      period: result.period,
      count: result.count,
      date: result.date,
    }));
  }

  async getUserRevenueStatistics(
    params: GetUserRevenueStatisticsParams
  ): Promise<UserRevenueStatistic[]> {
    const { userId, startDate, endDate, breakdown } = params;

    const userObjectId = new mongoose.Types.ObjectId(userId);

    const startOfStartDate = new Date(startDate);
    startOfStartDate.setUTCHours(0, 0, 0, 0);

    const endOfEndDate = new Date(endDate);
    endOfEndDate.setUTCHours(23, 59, 59, 999);

    let dateGroupFormat: Record<string, unknown>;

    switch (breakdown) {
      case 'daily':
        dateGroupFormat = {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' },
        };
        break;
      case 'weekly':
        dateGroupFormat = {
          year: { $year: '$createdAt' },
          week: { $week: '$createdAt' },
        };
        break;
      case 'monthly':
        dateGroupFormat = {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
        };
        break;
      default:
        dateGroupFormat = {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' },
        };
    }

    const pipeline = [
      {
        $match: {
          receiver: userObjectId,
          createdAt: {
            $gte: startOfStartDate,
            $lte: endOfEndDate,
          },
        },
      },
      {
        $group: {
          _id: dateGroupFormat,
          revenue: { $sum: '$amount' },
          firstDate: { $min: '$createdAt' },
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
          revenue: 1,
          date: '$firstDate',
        },
      },
      {
        $sort: { date: 1 as 1 | -1 },
      },
    ];

    const results = await Transaction.aggregate(pipeline);

    return results.map(result => ({
      period: result.period,
      revenue: result.revenue,
      date: result.date,
    }));
  }
}

export default TransactionRepository;
