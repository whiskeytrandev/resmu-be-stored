import { Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { AuthenticatedRequest } from '../middlewares/auth';
import { AppError, asyncHandler } from '../middlewares/error-handler';
import { GroupDoc } from '../models/group';
import { TierDoc } from '../models/tier';
import { UserDoc } from '../models/user';
import { ListReferredUsersInput } from '../schemas/referral';
import referralService, {
  GetAllReferredUsersParams,
  GetReferredUsersParams,
} from '../services/referral';
import { ApiResponse } from '../types';
import { extractPaginationOptions } from '../utils/extract';
import { transformUser } from '../utils/user-transform';

class ReferralController {
  getReferredUsers = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const query = req.query as unknown as ListReferredUsersInput['query'];
      const referrerId = req.user._id;

      const paginationOptions = extractPaginationOptions(query);

      const params: GetReferredUsersParams = {
        referrerId: referrerId.toString(),
        paginationOptions,
        search: query.search,
        groupId: query.groupId,
      };

      const result = await referralService.getReferredUsers(params);

      const response: ApiResponse = {
        success: 1,
        data: {
          items: result.items.map(user => {
            const userData = user as typeof user & {
              group?: GroupDoc | null;
              tier?: TierDoc;
              ownedGroups?: Array<GroupDoc>;
            };
            const transformedUser = transformUser(user, {
              includeWallet: false,
              includeTimestamps: true,
              group: userData.group || null,
              tier: userData.tier || null,
              ownedGroups: userData.ownedGroups || [],
            });
            if (
              (user as UserDoc & { totalCommissionMake?: number })
                .totalCommissionMake !== undefined
            ) {
              transformedUser.totalCommissionMake = (
                user as UserDoc & { totalCommissionMake?: number }
              ).totalCommissionMake;
            }
            return transformedUser;
          }),
          pagination: result.pagination,
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  getReferredUsersByReferrer = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const referrerId = req.params.referrerId;

      const params: GetAllReferredUsersParams = {
        referrerId,
      };

      const users = await referralService.getAllReferredUsers(params);

      const response: ApiResponse = {
        success: 1,
        data: {
          items: users.map(user => {
            const userData = user as typeof user & {
              group?: GroupDoc | null;
              tier?: TierDoc;
              ownedGroups?: Array<GroupDoc>;
            };
            const transformedUser = transformUser(user, {
              includeWallet: false,
              includeTimestamps: true,
              group: userData.group || null,
              tier: userData.tier || null,
              ownedGroups: userData.ownedGroups || [],
            });
            if (
              (user as UserDoc & { totalCommissionMake?: number })
                .totalCommissionMake !== undefined
            ) {
              transformedUser.totalCommissionMake = (
                user as UserDoc & { totalCommissionMake?: number }
              ).totalCommissionMake;
            }
            return transformedUser;
          }),
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );
}

export const referralController = new ReferralController();
export default referralController;
