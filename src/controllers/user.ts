import { Request, Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { AuthenticatedRequest } from '../middlewares/auth';
import { AppError, asyncHandler } from '../middlewares/error-handler';
import { GroupDoc } from '../models/group';
import { TierDoc } from '../models/tier';
import {
  GetReferreeStatisticsParams,
  ReferreeStatistic,
} from '../repositories/referral';
import {
  GetReferreeCommissionStatisticsParams,
  ReferreeCommissionStatistic,
} from '../repositories/referral-commission';
import {
  GetUserRevenueStatisticsParams,
  UserRevenueStatistic,
} from '../repositories/transaction';
import {
  GetUserRegistrationStatisticsParams,
  UserRegistrationStatistic,
} from '../repositories/user';
import {
  CreateUserInput,
  DeleteUserInput,
  GetReferreeCommissionStatisticsInput,
  GetReferreeStatisticsInput,
  GetUserInput,
  GetUserRevenueStatisticsInput,
  GetUserStatisticsInput,
  ListUsersInput,
  UpdateUserInput,
} from '../schemas/user';
import userService, {
  CreateUserParams,
  UpdateUserParams,
} from '../services/user';
import { ApiResponse } from '../types';
import { extractPaginationOptions } from '../utils/extract';
import { transformUser } from '../utils/user-transform';

class UserController {
  createUser = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const body = req.body as CreateUserInput['body'];
      const adminId = req.user._id;

      const createParams: CreateUserParams = {
        email: body.email,
        firstName: body.firstName,
        lastName: body.lastName,
        groupId: body.groupId,
        adminId,
      };

      await userService.createUser(createParams);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.CREATED).json(response);
    }
  );

  listUsers = asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      const query = req.query as unknown as ListUsersInput['query'];

      const paginationOptions = extractPaginationOptions(query);
      const search = query.search;

      const result = await userService.listUsers({
        paginationOptions,
        search,
      });

      const response: ApiResponse = {
        success: 1,
        data: {
          items: result.items.map(user => {
            const userData = user as typeof user & {
              group?: GroupDoc | null;
              tier?: TierDoc;
              ownedGroups?: Array<GroupDoc>;
            };
            return transformUser(user, {
              includeWallet: true,
              includeTimestamps: true,
              group: userData.group || null,
              tier: userData.tier || null,
              ownedGroups: userData.ownedGroups || [],
            });
          }),
          pagination: result.pagination,
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  getUser = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const params = req.params as GetUserInput['params'];

    const user = await userService.getUserById(params.id);

    const response: ApiResponse = {
      success: 1,
      data: {
        user: transformUser(user, {
          includeWallet: false,
          includeTimestamps: true,
        }),
      },
    };

    res.status(StatusCode.OK).json(response);
  });

  updateUser = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const params = req.params as UpdateUserInput['params'];
      const body = req.body as UpdateUserInput['body'];

      const updateParams: UpdateUserParams = {
        userId: params.id,
        firstName: body.firstName,
        lastName: body.lastName,
        dateOfBirth: body.dateOfBirth,
        updatedBy: req.user._id,
      };

      await userService.updateUser(updateParams);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  deleteUser = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const params = req.params as DeleteUserInput['params'];

      await userService.deleteUser(params.id);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  getStatistics = asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      const query = req.query as unknown as GetUserStatisticsInput['query'];

      const params: GetUserRegistrationStatisticsParams = {
        startDate: query.startDate,
        endDate: query.endDate,
        breakdown: query.breakdown,
      };

      const statistics = await userService.getUserStatistics(params);

      const response: ApiResponse = {
        success: 1,
        data: {
          statistics,
          summary: {
            total: statistics.reduce(
              (sum: number, stat: UserRegistrationStatistic) =>
                sum + stat.count,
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

  getDailyStatistics = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const userId = req.user._id;

      const statistics = await userService.getDailyStatistics(userId);

      const response: ApiResponse = {
        success: 1,
        data: statistics,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  getUserRevenueStatistics = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const query =
        req.query as unknown as GetUserRevenueStatisticsInput['query'];
      const userId = req.user._id.toString();

      const params: GetUserRevenueStatisticsParams = {
        userId,
        startDate: query.startDate,
        endDate: query.endDate,
        breakdown: query.breakdown,
      };

      const statistics = await userService.getUserRevenueStatistics(params);

      const response: ApiResponse = {
        success: 1,
        data: {
          statistics,
          summary: {
            total: statistics.reduce(
              (sum: number, stat: UserRevenueStatistic) => sum + stat.revenue,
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

  getReferreeCommissionStatistics = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const query =
        req.query as unknown as GetReferreeCommissionStatisticsInput['query'];
      const referrerId = req.user._id.toString();

      const params: GetReferreeCommissionStatisticsParams = {
        referrerId,
        startDate: query.startDate,
        endDate: query.endDate,
        breakdown: query.breakdown,
      };

      const statistics =
        await userService.getReferreeCommissionStatistics(params);

      const totalLeft = statistics.reduce(
        (sum: number, stat: ReferreeCommissionStatistic) =>
          sum + stat.totalLeftEarned,
        0
      );
      const totalRight = statistics.reduce(
        (sum: number, stat: ReferreeCommissionStatistic) =>
          sum + stat.totalRightEarned,
        0
      );
      const totalPending = statistics.reduce(
        (sum: number, stat: ReferreeCommissionStatistic) =>
          sum + stat.totalPendingEarned,
        0
      );

      const response: ApiResponse = {
        success: 1,
        data: {
          statistics,
          summary: {
            totalLeftEarned: totalLeft,
            totalRightEarned: totalRight,
            totalPendingEarned: totalPending,
            totalEarned: totalLeft + totalRight + totalPending,
            periodCount: statistics.length,
            breakdown: query.breakdown || 'daily',
          },
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  getReferreeStatistics = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const query = req.query as unknown as GetReferreeStatisticsInput['query'];
      const referrerId = req.user._id.toString();

      const params: GetReferreeStatisticsParams = {
        referrerId,
        startDate: query.startDate,
        endDate: query.endDate,
        breakdown: query.breakdown,
      };

      const statistics = await userService.getReferreeStatistics(params);

      const response: ApiResponse = {
        success: 1,
        data: {
          statistics,
          summary: {
            total: statistics.reduce(
              (sum: number, stat: ReferreeStatistic) => sum + stat.count,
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
}

export const userController = new UserController();
export default userController;
