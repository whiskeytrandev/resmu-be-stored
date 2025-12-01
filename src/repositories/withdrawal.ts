import mongoose from 'mongoose';

import {
  Withdrawal,
  WithdrawalDoc,
  WithdrawalStatus,
} from '../models/withdrawal';
import { PaginatedResponse, PaginationOptions } from '../types';
import { IdLike } from '../types/like';
import { combineFilters, extractSortFromFilters } from '../utils/sort';

export interface ListWithdrawalsParams {
  userId?: IdLike;
  status?: WithdrawalStatus;
  paginationOptions: PaginationOptions;
}

class WithdrawalRepository {
  constructor() {}

  async findById(
    withdrawalId: string,
    session?: mongoose.ClientSession
  ): Promise<WithdrawalDoc | null> {
    return Withdrawal.findById(withdrawalId).session(session || null);
  }

  async createWithdrawal(
    withdrawalData: {
      userId: IdLike;
      amount: number;
      status?: WithdrawalStatus;
      conversionRate: number;
      walletInfo: {
        address: string;
        network?: string;
        type?: string;
      };
    },
    session?: mongoose.ClientSession
  ): Promise<WithdrawalDoc> {
    const withdrawal = new Withdrawal(withdrawalData);
    await withdrawal.save({ session });
    return withdrawal;
  }

  async updateWithdrawal(
    withdrawalId: IdLike,
    updateData: Partial<WithdrawalDoc>,
    session?: mongoose.ClientSession
  ): Promise<WithdrawalDoc | null> {
    const withdrawal = await Withdrawal.findById(withdrawalId).session(
      session || null
    );
    if (!withdrawal) {
      return null;
    }

    Object.assign(withdrawal, updateData);
    await withdrawal.save({ session });
    return withdrawal;
  }

  async findPendingByUserId(
    userId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<WithdrawalDoc | null> {
    return Withdrawal.findOne({
      userId,
      status: WithdrawalStatus.PENDING,
    }).session(session || null);
  }

  async listWithdrawals(
    params: ListWithdrawalsParams
  ): Promise<PaginatedResponse<WithdrawalDoc>> {
    const { userId, status, paginationOptions } = params;
    const { page, limit } = paginationOptions;

    let filter: Record<string, unknown> = {};

    if (userId) {
      filter.userId = userId;
    }

    if (status) {
      filter.status = status;
    }

    filter = combineFilters(filter, paginationOptions);

    const sort = extractSortFromFilters(paginationOptions.filters);
    if (Object.keys(sort).length === 0) {
      sort.createdAt = -1;
    }

    const skip = (page - 1) * limit;

    const [items, totalItems] = await Promise.all([
      Withdrawal.find(filter).sort(sort).skip(skip).limit(limit),
      Withdrawal.countDocuments(filter),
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
}

export default WithdrawalRepository;
