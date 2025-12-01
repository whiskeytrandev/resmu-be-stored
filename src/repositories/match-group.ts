import mongoose from 'mongoose';

import {
  MatchGroup,
  MatchGroupDoc,
  MatchGroupStatus,
} from '../models/match-group';
import { PaginatedResponse, PaginationOptions } from '../types';
import { combineFilters, extractSortFromFilters } from '../utils/sort';

export interface ListMatchGroupsParams {
  paginationOptions: PaginationOptions;
  search?: string;
  includeParticipants?: boolean;
  participantsLimit?: number;
  includeMatches?: boolean;
}

export interface GetMatchGroupStatisticsParams {
  startDate: Date;
  endDate: Date;
  breakdown?: 'daily' | 'weekly' | 'monthly';
}

export interface MatchGroupStatistic {
  period: string;
  count: number;
  date: Date;
}

class MatchGroupRepository {
  constructor() {}

  async findById(matchGroupId: string): Promise<MatchGroupDoc | null> {
    return MatchGroup.findById(matchGroupId);
  }

  async createMatchGroup(
    matchGroupData: {
      startTime: Date;
      status: MatchGroupStatus;
      metadata: { title: string };
    },
    session?: mongoose.ClientSession
  ): Promise<MatchGroupDoc> {
    const matchGroup = new MatchGroup(matchGroupData);
    await matchGroup.save({ session });
    return matchGroup;
  }

  async listMatchGroups(
    params: ListMatchGroupsParams
  ): Promise<PaginatedResponse<MatchGroupDoc>> {
    const { paginationOptions, search, includeMatches } = params;
    const { page, limit } = paginationOptions;

    let filter: Record<string, unknown> = {};

    if (search && search.trim().length > 0) {
      filter['metadata.title'] = { $regex: search, $options: 'i' };
    }

    filter = combineFilters(filter, paginationOptions);

    const sort = extractSortFromFilters(paginationOptions.filters);
    if (Object.keys(sort).length === 0) {
      sort.startTime = -1;
    }

    const skip = (page - 1) * limit;

    if (includeMatches) {
      return this.listMatchGroupsWithAggregate(filter, sort, skip, limit);
    }

    const [items, totalItems] = await Promise.all([
      MatchGroup.find(filter).sort(sort).skip(skip).limit(limit),
      MatchGroup.countDocuments(filter),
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

  private async listMatchGroupsWithAggregate(
    filter: Record<string, unknown>,
    sort: Record<string, 1 | -1>,
    skip: number,
    limit: number
  ): Promise<PaginatedResponse<MatchGroupDoc>> {
    const pipeline: mongoose.PipelineStage[] = [
      { $match: filter },
      {
        $lookup: {
          from: 'matches',
          let: { matchGroupId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ['$groupId', '$$matchGroupId'] },
              },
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
          ],
          as: 'matches',
        },
      },
    ];

    const sortStage: Record<string, 1 | -1> = {};
    for (const [key, value] of Object.entries(sort)) {
      sortStage[key] = value as 1 | -1;
    }

    if (Object.keys(sortStage).length > 0) {
      pipeline.push({ $sort: sortStage });
    }

    const countPipeline = [{ $match: filter }, { $count: 'total' }];

    const [items, countResult] = await Promise.all([
      MatchGroup.aggregate([...pipeline, { $skip: skip }, { $limit: limit }]),
      MatchGroup.aggregate(countPipeline),
    ]);

    const totalItems = countResult[0]?.total || 0;
    const totalPages = Math.ceil(totalItems / limit);

    return {
      items: items as MatchGroupDoc[],
      pagination: {
        currentPage: Math.floor(skip / limit) + 1,
        totalPages,
        totalItems,
        hasNext: skip + limit < totalItems,
        hasPrev: skip > 0,
      },
    };
  }

  async updateMatchGroup(
    matchGroupId: string,
    updateData: Partial<MatchGroupDoc>,
    session?: mongoose.ClientSession
  ): Promise<MatchGroupDoc | null> {
    const matchGroup = await MatchGroup.findById(matchGroupId).session(
      session || null
    );
    if (!matchGroup) {
      return null;
    }

    Object.assign(matchGroup, updateData);
    await matchGroup.save({ session });
    return matchGroup;
  }

  async updateMatchGroupStatus(
    matchGroupId: string,
    status: MatchGroupStatus,
    completedAt?: Date,
    session?: mongoose.ClientSession
  ): Promise<void> {
    const updateData: { status: MatchGroupStatus; completedAt?: Date } = {
      status,
    };
    if (completedAt) {
      updateData.completedAt = completedAt;
    }

    await MatchGroup.findByIdAndUpdate(
      matchGroupId,
      { $set: updateData },
      { session: session || undefined }
    );
  }

  async findByStatus(status: MatchGroupStatus): Promise<MatchGroupDoc[]> {
    return MatchGroup.find({ status });
  }

  async findAndUpdateScheduledToLive(
    currentTime: Date,
    session?: mongoose.ClientSession
  ): Promise<number> {
    const normalizedTime = new Date(currentTime);
    normalizedTime.setSeconds(0, 0);
    normalizedTime.setMilliseconds(0);

    const result = await MatchGroup.updateMany(
      {
        status: MatchGroupStatus.SCHEDULED,
        startTime: {
          $lte: normalizedTime,
        },
      },
      {
        $set: {
          status: MatchGroupStatus.LIVE,
        },
      },
      { session: session || undefined }
    );

    return result.modifiedCount;
  }

  async getMatchGroupStatistics(
    params: GetMatchGroupStatisticsParams
  ): Promise<MatchGroupStatistic[]> {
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

    const results = await MatchGroup.aggregate(pipeline);

    return results.map(result => ({
      period: result.period,
      count: result.count,
      date: result.date,
    }));
  }
}

export default MatchGroupRepository;
