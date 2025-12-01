import { Response } from 'express';
import mongoose from 'mongoose';

import { StatusCode } from '../enums/status-code';
import { AuthenticatedRequest } from '../middlewares/auth';
import { AppError, asyncHandler } from '../middlewares/error-handler';
import {
  GetMatchGroupStatisticsParams,
  MatchGroupStatistic,
} from '../repositories/match-group';
import {
  CreateMatchGroupInput,
  DeleteMatchGroupInput,
  DeleteMatchInput,
  GetMatchGroupDetailInput,
  GetMatchGroupStatisticsInput,
  GetMatchParticipantsInput,
  ListMatchGroupsInput,
  UpdateMatchGroupInput,
  UpdateMatchScoreInput,
  UpdateMatchStatusInput,
} from '../schemas/match-group';
import matchGroupService, {
  CreateMatchGroupParams,
  UpdateMatchGroupParams,
} from '../services/match-group';
import { ApiResponse } from '../types';
import { extractPaginationOptions } from '../utils/extract';
import {
  transformMatchGroup,
  transformMatchParticipant,
} from '../utils/match-group-transform';

class MatchGroupController {
  createMatchGroup = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const body = req.body as CreateMatchGroupInput['body'];

      const createParams: CreateMatchGroupParams = {
        startTime: body.startTime,
        matches: body.matches.map(match => ({
          startTime: match.startTime,
          outcomes: match.outcomes.map(o => ({
            outcomeId: o.outcomeId,
            as: o.as,
            score: o.score,
          })),
        })),
        createdBy: req.user._id,
      };

      const matchGroup = await matchGroupService.createMatchGroup(createParams);

      if (!matchGroup) {
        throw new AppError(
          'Failed to create Match Group',
          StatusCode.INTERNAL_SERVER_ERROR
        );
      }

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.CREATED).json(response);
    }
  );

  listMatchGroups = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const query = req.query as unknown as ListMatchGroupsInput['query'];

      const paginationOptions = extractPaginationOptions(query);
      const search = query.search;
      const includeParticipants = query.includeParticipants;
      const participantsLimit = query.participantsLimit;
      const includeMatches = query.includeMatches;

      const userId = req.user?._id;

      const result = await matchGroupService.listMatchGroups(
        {
          paginationOptions,
          search,
          includeParticipants,
          participantsLimit,
          includeMatches,
        },
        userId
      );

      const response: ApiResponse = {
        success: 1,
        data: {
          items: result.items.map(matchGroup => {
            const matches = (matchGroup as { matches?: unknown }).matches;
            const participants = (matchGroup as { participants?: unknown })
              .participants;
            const totalParticipantsCount = (
              matchGroup as { totalParticipantsCount?: number }
            ).totalParticipantsCount;
            const isPredicted = (matchGroup as { isPredicted?: boolean })
              .isPredicted;

            return transformMatchGroup(matchGroup, {
              matches: matches as
                | Array<{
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
                | undefined,
              participants: participants as
                | Array<{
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
                  }>
                | undefined,
              totalParticipantsCount,
              isPredicted,
            });
          }),
          pagination: result.pagination,
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  getMatchGroupDetail = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const params = req.params as GetMatchGroupDetailInput['params'];
      const query = req.query as unknown as GetMatchGroupDetailInput['query'];

      const userId = req.user?._id;

      const matchGroup = await matchGroupService.getMatchGroupDetail(
        params.id,
        {
          includeParticipants: query?.includeParticipants,
          participantsLimit: query?.participantsLimit,
          includeMatches: query?.includeMatches,
        },
        userId
      );

      const matches = (matchGroup as { matches?: unknown }).matches;
      const participants = (matchGroup as { participants?: unknown })
        .participants;
      const totalParticipantsCount = (
        matchGroup as { totalParticipantsCount?: number }
      ).totalParticipantsCount;
      const isPredicted = (matchGroup as { isPredicted?: boolean }).isPredicted;

      const response: ApiResponse = {
        success: 1,
        data: {
          matchGroup: transformMatchGroup(matchGroup, {
            matches: matches as
              | Array<{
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
              | undefined,
            participants: participants as
              | Array<{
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
                }>
              | undefined,
            totalParticipantsCount,
            isPredicted,
          }),
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  updateMatchGroup = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const params = req.params as UpdateMatchGroupInput['params'];
      const body = req.body as UpdateMatchGroupInput['body'];

      const updateParams: UpdateMatchGroupParams = {
        matchGroupId: params.id,
        startTime: body.startTime,
        status: body.status,
        matches: body.matches?.map(match => ({
          id: match.id,
          startTime: match.startTime,
          outcomes: match.outcomes?.map(o => ({
            outcomeId: o.outcomeId,
            as: o.as,
            score: o.score,
          })),
        })),
        updatedBy: req.user._id,
      };

      await matchGroupService.updateMatchGroup(updateParams);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  deleteMatchGroup = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const params = req.params as DeleteMatchGroupInput['params'];

      await matchGroupService.deleteMatchGroup(params.id);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  updateMatchStatus = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const params = req.params as UpdateMatchStatusInput['params'];
      const body = req.body as UpdateMatchStatusInput['body'];

      await matchGroupService.updateMatchStatus(
        params.id,
        body.status,
        req.user._id
      );

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  updateMatchScore = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const params = req.params as UpdateMatchScoreInput['params'];
      const body = req.body as UpdateMatchScoreInput['body'];

      await matchGroupService.updateMatchScore(
        params.id,
        body.outcomes.map(o => ({
          outcomeId: o.outcomeId,
          as: o.as,
          score: o.score,
        })),
        req.user._id
      );

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  deleteMatch = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const params = req.params as DeleteMatchInput['params'];

      await matchGroupService.deleteMatch(params.id);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  getStatistics = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const query =
        req.query as unknown as GetMatchGroupStatisticsInput['query'];

      const params: GetMatchGroupStatisticsParams = {
        startDate: query.startDate,
        endDate: query.endDate,
        breakdown: query.breakdown,
      };

      const statistics =
        await matchGroupService.getMatchGroupStatistics(params);

      const response: ApiResponse = {
        success: 1,
        data: {
          statistics,
          summary: {
            total: statistics.reduce(
              (sum: number, stat: MatchGroupStatistic) => sum + stat.count,
              0
            ),
            periodCount: statistics.length,
            breakdown: query.breakdown || 'daily',
          },
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  getMatchParticipants = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const params = req.params as GetMatchParticipantsInput['params'];

      const participants = await matchGroupService.getMatchParticipants(
        params.id
      );

      const response: ApiResponse = {
        success: 1,
        data: {
          participants: participants.map(participant =>
            transformMatchParticipant(participant)
          ),
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );
}

export const matchGroupController = new MatchGroupController();
export default matchGroupController;
