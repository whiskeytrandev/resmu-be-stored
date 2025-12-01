import { Request, Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { AuthenticatedRequest } from '../middlewares/auth';
import { asyncHandler } from '../middlewares/error-handler';
import { ListTiersInput, UpdateTierInput } from '../schemas/tier';
import tierService, { UpdateTierParams } from '../services/tier';
import { ApiResponse } from '../types';
import { extractPaginationOptions } from '../utils/extract';
import { transformTier } from '../utils/tier-transform';

class TierController {
  listTiers = asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      const query = req.query as unknown as ListTiersInput['query'];

      const paginationOptions = extractPaginationOptions(query);
      const search = query.search;

      const result = await tierService.listTiers({
        paginationOptions,
        search,
      });

      const response: ApiResponse = {
        success: 1,
        data: {
          items: result.items.map(tier => transformTier(tier)),
          pagination: result.pagination,
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  updateTier = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const params = req.params as UpdateTierInput['params'];
      const body = req.body as UpdateTierInput['body'];

      const updateParams: UpdateTierParams = {
        tierId: params.id,
        name: body.name,
        description: body.description,
        referralCommission: body.referralCommission,
      };

      await tierService.updateTier(updateParams);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );
}

export const tierController = new TierController();
export default tierController;
