import { Response } from 'express';
import mongoose from 'mongoose';

import { StatusCode } from '../enums/status-code';
import { AuthenticatedRequest } from '../middlewares/auth';
import { AppError, asyncHandler } from '../middlewares/error-handler';
import { WithdrawalStatus } from '../models/withdrawal';
import {
  ApproveWithdrawalInput,
  CreateWithdrawalInput,
  ListWithdrawalsInput,
  RejectWithdrawalInput,
} from '../schemas/withdrawal';
import withdrawalService, {
  ApproveWithdrawalParams,
  CreateWithdrawalParams,
  RejectWithdrawalParams,
} from '../services/withdrawal';
import { ApiResponse } from '../types';
import { extractPaginationOptions } from '../utils/extract';
import { transformWithdrawal } from '../utils/withdrawal-transform';

class WithdrawalController {
  createWithdrawal = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const body = req.body as CreateWithdrawalInput['body'];
      const userId = req.user._id.toString();

      const createParams: CreateWithdrawalParams = {
        userId,
        amount: body.amount,
        walletInfo: body.walletInfo,
      };

      await withdrawalService.createWithdrawal(createParams);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.CREATED).json(response);
    }
  );

  approveWithdrawal = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const params = req.params as ApproveWithdrawalInput['params'];
      const adminId = req.user._id;

      const approveParams: ApproveWithdrawalParams = {
        withdrawalId: new mongoose.Types.ObjectId(params.id),
        adminId,
      };

      await withdrawalService.approveWithdrawal(approveParams);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  rejectWithdrawal = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const params = req.params as RejectWithdrawalInput['params'];
      const body = req.body as RejectWithdrawalInput['body'];
      const adminId = req.user._id;

      const rejectParams: RejectWithdrawalParams = {
        withdrawalId: new mongoose.Types.ObjectId(params.id),
        adminId,
        reason: body.reason,
      };

      await withdrawalService.rejectWithdrawal(rejectParams);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  listWithdrawals = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const query = req.query as unknown as ListWithdrawalsInput['query'];
      const user = req.user;

      const paginationOptions = extractPaginationOptions(query);

      const status = query.status
        ? (query.status as WithdrawalStatus)
        : undefined;

      const userId =
        user.role === 'admin' && query.userId
          ? new mongoose.Types.ObjectId(query.userId)
          : user.role === 'user'
            ? user._id
            : undefined;

      const result = await withdrawalService.listWithdrawals({
        userId,
        status,
        paginationOptions,
      });

      const response: ApiResponse = {
        success: 1,
        data: {
          items: result.items.map(withdrawal =>
            transformWithdrawal(withdrawal, {
              includeTimestamps: true,
            })
          ),
          pagination: result.pagination,
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );
}

export const withdrawalController = new WithdrawalController();
export default withdrawalController;
