import mongoose from 'mongoose';

import { GroupDoc } from '../models/group';
import { TierDoc } from '../models/tier';
import { Role, User, UserDoc } from '../models/user';
import { PaginatedResponse, PaginationOptions } from '../types';
import { IdLike } from '../types/like';
import { combineFilters, extractSortFromFilters } from '../utils/sort';

export interface ListUsersParams {
  paginationOptions: PaginationOptions;
  search?: string;
}

export interface GetUserRegistrationStatisticsParams {
  startDate: Date;
  endDate: Date;
  breakdown?: 'daily' | 'weekly' | 'monthly';
}

export interface UserRegistrationStatistic {
  period: string;
  count: number;
  date: Date;
}

class UserRepository {
  constructor() {}

  async findById(userId: string): Promise<UserDoc | null> {
    return User.findOne({
      _id: userId,
      role: Role.USER,
      'flags.isDeleted': false,
      'flags.isDisabled': false,
    }).select('+flags');
  }

  async findByEmail(email: string): Promise<UserDoc | null> {
    return User.findOne({
      email: email.toLowerCase(),
      'flags.isDeleted': false,
    }).select('+flags');
  }

  async listUsers(
    params: ListUsersParams
  ): Promise<PaginatedResponse<UserDoc>> {
    const { paginationOptions, search } = params;
    const { page, limit } = paginationOptions;

    let filter: Record<string, unknown> = {
      role: Role.USER,
      'flags.isDeleted': false,
      'flags.isDisabled': false,
    };

    if (search && search.trim().length > 0) {
      filter.$or = [
        { 'personalInfo.firstName': { $regex: search, $options: 'i' } },
        { 'personalInfo.lastName': { $regex: search, $options: 'i' } },
      ];
    }

    filter = combineFilters(filter, paginationOptions);

    const sortObj = extractSortFromFilters(paginationOptions.filters);
    if (Object.keys(sortObj).length === 0) {
      sortObj.createdAt = -1;
    }

    const skip = (page - 1) * limit;

    const pipeline = [
      {
        $match: filter,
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
        $lookup: {
          from: 'groups',
          localField: 'groupId',
          foreignField: '_id',
          as: 'group',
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
        $lookup: {
          from: 'groups',
          localField: '_id',
          foreignField: 'ownerId',
          as: 'ownedGroups',
        },
      },
      {
        $addFields: {
          referralCount: { $size: '$referrals' },
        },
      },
      {
        $unwind: {
          path: '$group',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $unwind: {
          path: '$tier',
          preserveNullAndEmptyArrays: false,
        },
      },
      {
        $project: {
          referrals: 0,
        },
      },
      {
        $facet: {
          items: [{ $sort: sortObj }, { $skip: skip }, { $limit: limit }],
          totalItems: [{ $count: 'count' }],
        },
      },
    ];

    const result = await User.aggregate(pipeline);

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
      if (userData.group !== undefined) {
        (user as UserDoc & { group?: GroupDoc | null }).group =
          userData.group as GroupDoc | null;
      }
      if (userData.tier !== undefined) {
        (user as UserDoc & { tier?: TierDoc }).tier = userData.tier as TierDoc;
      }
      if (userData.ownedGroups !== undefined) {
        (user as UserDoc & { ownedGroups?: GroupDoc[] }).ownedGroups =
          userData.ownedGroups as GroupDoc[];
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

  async softDeleteUser(userId: string): Promise<UserDoc | null> {
    const user = await User.findByIdAndUpdate(
      userId,
      { $set: { 'flags.isDeleted': true } },
      { new: true }
    ).select('+flags');

    return user;
  }

  async updateGroupId(
    userId: string,
    groupId: IdLike | null
  ): Promise<UserDoc | null> {
    const updateData: Record<string, unknown> = {};
    if (groupId === null) {
      updateData.$unset = { groupId: 1 };
    } else {
      updateData.$set = { groupId };
    }

    const user = await User.findByIdAndUpdate(userId, updateData, {
      new: true,
    }).select('+flags');

    return user;
  }

  async getUserRegistrationStatistics(
    params: GetUserRegistrationStatisticsParams
  ): Promise<UserRegistrationStatistic[]> {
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
          role: Role.USER,
          'flags.isDeleted': false,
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

    const results = await User.aggregate(pipeline);

    return results.map(result => ({
      period: result.period,
      count: result.count,
      date: result.date,
    }));
  }

  async getDailyReferralCount(referrerId: IdLike, date: Date): Promise<number> {
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const { Referral } = await import('../models/referral');
    const count = await Referral.countDocuments({
      referrerId,
      createdAt: {
        $gte: startOfDay,
        $lte: endOfDay,
      },
    });

    return count;
  }

  async getDailyReferralCountByGroupSide(
    referrerId: IdLike,
    date: Date,
    side: 'LEFT' | 'RIGHT'
  ): Promise<number> {
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);

    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const { Referral } = await import('../models/referral');
    const { GroupSide } = await import('../models/group');

    const referrerObjectId = new mongoose.Types.ObjectId(referrerId);
    const groupSideValue = side === 'LEFT' ? GroupSide.LEFT : GroupSide.RIGHT;

    const result = await Referral.aggregate([
      {
        $match: {
          referrerId: referrerObjectId,
          createdAt: {
            $gte: startOfDay,
            $lte: endOfDay,
          },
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
          preserveNullAndEmptyArrays: false,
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
          preserveNullAndEmptyArrays: false,
        },
      },
      {
        $match: {
          'group.side': groupSideValue,
        },
      },
      {
        $count: 'count',
      },
    ]);

    return result.length > 0 ? result[0].count : 0;
  }

  async getTotalReferralCount(referrerId: IdLike): Promise<number> {
    const { Referral } = await import('../models/referral');
    const count = await Referral.countDocuments({
      referrerId,
    });

    return count;
  }

  async getTotalReferralCountByGroupSide(
    referrerId: IdLike,
    side: 'LEFT' | 'RIGHT'
  ): Promise<number> {
    const { Referral } = await import('../models/referral');
    const { GroupSide } = await import('../models/group');

    const referrerObjectId = new mongoose.Types.ObjectId(referrerId);
    const groupSideValue = side === 'LEFT' ? GroupSide.LEFT : GroupSide.RIGHT;

    const result = await Referral.aggregate([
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
          as: 'referree',
        },
      },
      {
        $unwind: {
          path: '$referree',
          preserveNullAndEmptyArrays: false,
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
          preserveNullAndEmptyArrays: false,
        },
      },
      {
        $match: {
          'group.side': groupSideValue,
        },
      },
      {
        $count: 'count',
      },
    ]);

    return result.length > 0 ? result[0].count : 0;
  }
}

export default UserRepository;
