import mongoose from 'mongoose';

import { GroupDoc } from '../models/group';
import { Referral, ReferralDoc } from '../models/referral';
import { TierDoc } from '../models/tier';
import { Role, User, UserDoc } from '../models/user';
import { PaginatedResponse, PaginationOptions } from '../types';
import { IdLike } from '../types/like';
import { combineFilters, extractSortFromFilters } from '../utils/sort';

export interface ListReferredUsersParams {
  referrerId: IdLike;
  paginationOptions: PaginationOptions;
  search?: string;
  groupId?: string;
}

export interface GetReferreeStatisticsParams {
  referrerId: IdLike;
  startDate: Date;
  endDate: Date;
  breakdown?: 'daily' | 'weekly' | 'monthly';
}

export interface ReferreeStatistic {
  period: string;
  count: number;
  date: Date;
}

class ReferralRepository {
  constructor() {}

  async findByReferrerId(referrerId: IdLike): Promise<ReferralDoc[]> {
    return Referral.find({ referrerId });
  }

  async findByReferreeId(referreeId: IdLike): Promise<ReferralDoc | null> {
    return Referral.findOne({ referreeId }).select('referrerId referreeId');
  }

  async findAllReferrees(referrerId: IdLike): Promise<IdLike[]> {
    const referrals = await Referral.find({ referrerId }).select('referreeId');
    return referrals.map(r => r.referreeId);
  }

  async findAll(): Promise<ReferralDoc[]> {
    return Referral.find().select('referrerId referreeId');
  }

  async listReferredUsers(
    params: ListReferredUsersParams
  ): Promise<PaginatedResponse<UserDoc>> {
    const { referrerId, paginationOptions, search, groupId } = params;
    const { page, limit } = paginationOptions;

    const referrerObjectId = new mongoose.Types.ObjectId(referrerId);

    const userFilter: Record<string, unknown> = {
      role: Role.USER,
      'flags.isDeleted': false,
      'flags.isDisabled': false,
    };

    const andConditions: Record<string, unknown>[] = [];

    if (search && search.trim().length > 0) {
      andConditions.push({
        $or: [
          { 'personalInfo.firstName': { $regex: search, $options: 'i' } },
          { 'personalInfo.lastName': { $regex: search, $options: 'i' } },
        ],
      });
    }

    if (groupId !== undefined && groupId !== null && groupId !== '') {
      userFilter.groupId = new mongoose.Types.ObjectId(groupId);
    } else {
      andConditions.push({
        $or: [{ groupId: { $exists: false } }, { groupId: null }],
      });
    }

    if (andConditions.length > 0) {
      if (userFilter.$and) {
        (userFilter.$and as Record<string, unknown>[]).push(...andConditions);
      } else {
        userFilter.$and = andConditions;
      }
    }

    const paginationFilters = combineFilters({}, paginationOptions);
    Object.assign(userFilter, paginationFilters);

    const sortObj = extractSortFromFilters(paginationOptions.filters);
    if (Object.keys(sortObj).length === 0) {
      sortObj.createdAt = -1;
    }

    const skip = (page - 1) * limit;

    const pipeline = [
      {
        $match: {
          referrerId: referrerObjectId,
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'referreeId',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $unwind: {
          path: '$user',
          preserveNullAndEmptyArrays: false,
        },
      },
      {
        $replaceRoot: {
          newRoot: '$user',
        },
      },
      {
        $lookup: {
          from: 'groups',
          localField: 'groupId',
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
        $lookup: {
          from: 'tiers',
          localField: 'tierId',
          foreignField: '_id',
          as: 'tier',
        },
      },
      {
        $unwind: {
          path: '$tier',
          preserveNullAndEmptyArrays: false,
        },
      },
      {
        $match: userFilter,
      },
      {
        $lookup: {
          from: 'referrals',
          localField: '_id',
          foreignField: 'referrerId',
          as: 'referrals',
        },
      },
      {
        $addFields: {
          referralCount: { $size: '$referrals' },
        },
      },
      {
        $project: {
          referrals: 0,
        },
      },
      {
        $lookup: {
          from: 'referralcommissions',
          let: { referreeId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$referrerId', referrerObjectId] },
                    { $eq: ['$referreeId', '$$referreeId'] },
                  ],
                },
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: '$amount' },
              },
            },
          ],
          as: 'commissionTotal',
        },
      },
      {
        $addFields: {
          totalCommissionMake: {
            $ifNull: [{ $arrayElemAt: ['$commissionTotal.total', 0] }, 0],
          },
        },
      },
      {
        $project: {
          commissionTotal: 0,
        },
      },
      {
        $facet: {
          items: [{ $sort: sortObj }, { $skip: skip }, { $limit: limit }],
          totalItems: [{ $count: 'count' }],
        },
      },
    ];

    const result = await Referral.aggregate(pipeline);

    const items = result[0]?.items || [];
    const totalItems = result[0]?.totalItems[0]?.count || 0;
    const totalPages = Math.ceil(totalItems / limit);

    const userDocs = items.map((item: unknown) => {
      const userData = item as Record<string, unknown>;
      const user = new User(userData);
      user.isNew = false;
      if (userData.referralCount !== undefined) {
        (user as UserDoc & { referralCount?: number }).referralCount =
          userData.referralCount as number;
      }
      if (userData.totalCommissionMake !== undefined) {
        (
          user as UserDoc & { totalCommissionMake?: number }
        ).totalCommissionMake = userData.totalCommissionMake as number;
      }
      if (userData.group !== undefined) {
        (user as UserDoc & { group?: GroupDoc | null }).group =
          userData.group as GroupDoc | null;
      }
      if (userData.tier !== undefined) {
        (user as UserDoc & { tier?: TierDoc }).tier = userData.tier as TierDoc;
      }
      return user as UserDoc;
    });

    return {
      items: userDocs,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async getAllReferredUsers(params: {
    referrerId: IdLike;
    search?: string;
    groupId?: string;
  }): Promise<UserDoc[]> {
    const { referrerId, search, groupId } = params;

    const referrerObjectId = new mongoose.Types.ObjectId(referrerId);

    const userFilter: Record<string, unknown> = {
      role: Role.USER,
      'flags.isDeleted': false,
      'flags.isDisabled': false,
    };

    const andConditions: Record<string, unknown>[] = [];

    if (search && search.trim().length > 0) {
      andConditions.push({
        $or: [
          { 'personalInfo.firstName': { $regex: search, $options: 'i' } },
          { 'personalInfo.lastName': { $regex: search, $options: 'i' } },
        ],
      });
    }

    if (groupId !== undefined && groupId !== null && groupId !== '') {
      userFilter.groupId = new mongoose.Types.ObjectId(groupId);
    } else {
      andConditions.push({
        $or: [{ groupId: { $exists: false } }, { groupId: null }],
      });
    }

    if (andConditions.length > 0) {
      if (userFilter.$and) {
        (userFilter.$and as Record<string, unknown>[]).push(...andConditions);
      } else {
        userFilter.$and = andConditions;
      }
    }

    const pipeline: mongoose.PipelineStage[] = [
      {
        $match: {
          referrerId: referrerObjectId,
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'referreeId',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $unwind: {
          path: '$user',
          preserveNullAndEmptyArrays: false,
        },
      },
      {
        $replaceRoot: {
          newRoot: '$user',
        },
      },
      {
        $lookup: {
          from: 'groups',
          localField: 'groupId',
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
        $lookup: {
          from: 'tiers',
          localField: 'tierId',
          foreignField: '_id',
          as: 'tier',
        },
      },
      {
        $unwind: {
          path: '$tier',
          preserveNullAndEmptyArrays: false,
        },
      },
      {
        $match: userFilter,
      },
      {
        $lookup: {
          from: 'referrals',
          localField: '_id',
          foreignField: 'referrerId',
          as: 'referrals',
        },
      },
      {
        $addFields: {
          referralCount: { $size: '$referrals' },
        },
      },
      {
        $project: {
          referrals: 0,
        },
      },
      {
        $lookup: {
          from: 'referralcommissions',
          let: { referreeId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$referrerId', referrerObjectId] },
                    { $eq: ['$referreeId', '$$referreeId'] },
                  ],
                },
              },
            },
            {
              $group: {
                _id: null,
                total: { $sum: '$amount' },
              },
            },
          ],
          as: 'commissionTotal',
        },
      },
      {
        $addFields: {
          totalCommissionMake: {
            $ifNull: [{ $arrayElemAt: ['$commissionTotal.total', 0] }, 0],
          },
        },
      },
      {
        $project: {
          commissionTotal: 0,
        },
      },
      {
        $sort: { createdAt: -1 },
      },
    ];

    const result = await Referral.aggregate(pipeline);

    const userDocs = result.map((item: unknown) => {
      const userData = item as Record<string, unknown>;
      const user = new User(userData);
      user.isNew = false;
      if (userData.referralCount !== undefined) {
        (user as UserDoc & { referralCount?: number }).referralCount =
          userData.referralCount as number;
      }
      if (userData.totalCommissionMake !== undefined) {
        (
          user as UserDoc & { totalCommissionMake?: number }
        ).totalCommissionMake = userData.totalCommissionMake as number;
      }
      if (userData.group !== undefined) {
        (user as UserDoc & { group?: GroupDoc | null }).group =
          userData.group as GroupDoc | null;
      }
      if (userData.tier !== undefined) {
        (user as UserDoc & { tier?: TierDoc }).tier = userData.tier as TierDoc;
      }
      return user as UserDoc;
    });

    return userDocs;
  }

  async getReferreeStatistics(
    params: GetReferreeStatisticsParams
  ): Promise<ReferreeStatistic[]> {
    const { referrerId, startDate, endDate, breakdown } = params;

    const startOfStartDate = new Date(startDate);
    startOfStartDate.setUTCHours(0, 0, 0, 0);

    const endOfEndDate = new Date(endDate);
    endOfEndDate.setUTCHours(23, 59, 59, 999);

    const referrerObjectId = new mongoose.Types.ObjectId(referrerId);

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
          referrerId: referrerObjectId,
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

    const results = await Referral.aggregate(pipeline);

    return results.map(result => ({
      period: result.period,
      count: result.count,
      date: result.date,
    }));
  }
}

export default ReferralRepository;
