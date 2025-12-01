import { Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { AuthenticatedRequest } from '../middlewares/auth';
import { AppError, asyncHandler } from '../middlewares/error-handler';
import {
  GetTransactionStatisticsParams,
  TransactionStatistic,
} from '../repositories/transaction';
import {
  GetTransactionStatisticsInput,
  TransferInput,
} from '../schemas/transaction';
import transactionService, { TransferParams } from '../services/transaction';
import { ApiResponse } from '../types';

class TransactionController {
  transfer = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const body = req.body as TransferInput['body'];
      const senderId = req.user._id.toString();

      const transferParams: TransferParams = {
        senderId,
        receiverId: body.receiverId,
        amount: body.amount,
        description: body.description,
      };

      await transactionService.transfer(transferParams);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  getStatistics = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const query =
        req.query as unknown as GetTransactionStatisticsInput['query'];

      const params: GetTransactionStatisticsParams = {
        startDate: query.startDate,
        endDate: query.endDate,
        breakdown: query.breakdown,
      };

      const statistics =
        await transactionService.getTransactionStatistics(params);

      const response: ApiResponse = {
        success: 1,
        data: {
          statistics,
          summary: {
            total: statistics.reduce(
              (sum: number, stat: TransactionStatistic) => sum + stat.count,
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

export const transactionController = new TransactionController();
export default transactionController;
