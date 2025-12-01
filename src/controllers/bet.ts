import { Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { AuthenticatedRequest } from '../middlewares/auth';
import { AppError, asyncHandler } from '../middlewares/error-handler';
import { CreateBetInput, ListBetsInput } from '../schemas/bet';
import betService, { CreateBetParams } from '../services/bet';
import { ApiResponse } from '../types';
import { transformBet } from '../utils/bet-transform';
import { extractPaginationOptions } from '../utils/extract';

class BetController {
  createBet = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const body = req.body as CreateBetInput['body'];
      const userId = req.user._id.toString();

      const createParams: CreateBetParams = {
        userId,
        matchGroupId: body.matchGroupId,
        amount: body.amount,
        predictions: body.predictions,
        insurance: body.insurance,
      };

      await betService.createBet(createParams);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.CREATED).json(response);
    }
  );

  listBets = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const query = req.query as unknown as ListBetsInput['query'];
      const userId = req.user._id;

      const paginationOptions = extractPaginationOptions(query);

      const result = await betService.listBets({
        userId,
        paginationOptions,
      });

      const response: ApiResponse = {
        success: 1,
        data: {
          items: result.items.map(bet =>
            transformBet(bet, { outcomes: result.outcomes })
          ),
          pagination: result.pagination,
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );
}

export const betController = new BetController();
export default betController;
