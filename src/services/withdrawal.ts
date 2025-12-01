import mongoose from 'mongoose';

import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares/error-handler';
import { NotificationType } from '../models/notification';
import { Transaction, TransactionType } from '../models/transaction';
import { User } from '../models/user';
import { WithdrawalDoc, WithdrawalStatus } from '../models/withdrawal';
import NotificationRepository from '../repositories/notification';
import WithdrawalRepository, {
  ListWithdrawalsParams,
} from '../repositories/withdrawal';
import { PaginatedResponse } from '../types';
import { IdLike } from '../types/like';
import {
  TransactionContext,
  TransactionWrapper,
} from '../utils/transaction-wrapper';
import configurationService from './configuration';

export interface CreateWithdrawalParams {
  userId: IdLike;
  amount: number;
  walletInfo: {
    address: string;
    network?: string;
    type?: string;
  };
}

export interface ApproveWithdrawalParams {
  withdrawalId: IdLike;
  adminId: IdLike;
}

export interface RejectWithdrawalParams {
  withdrawalId: IdLike;
  adminId: IdLike;
  reason?: string;
}

class WithdrawalService {
  private withdrawalRepository: WithdrawalRepository;
  private notificationRepository: NotificationRepository;

  constructor() {
    this.withdrawalRepository = new WithdrawalRepository();
    this.notificationRepository = new NotificationRepository();
  }

  async createWithdrawal(
    params: CreateWithdrawalParams
  ): Promise<WithdrawalDoc> {
    const { userId, amount, walletInfo } = params;

    if (amount <= 0) {
      throw new AppError(
        'Withdrawal amount must be greater than 0',
        StatusCode.BAD_REQUEST
      );
    }

    if (amount < 0.01) {
      throw new AppError(
        'Withdrawal amount must be at least 0.01',
        StatusCode.BAD_REQUEST
      );
    }

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        const user = await User.findById(userId)
          .select('+wallet')
          .session(session || null);

        if (!user) {
          throw new AppError('User not found', StatusCode.NOT_FOUND);
        }

        if (user.flags.isDeleted || user.flags.isDisabled) {
          throw new AppError('Account is not active', StatusCode.BAD_REQUEST);
        }

        if (user.wallet.balance < amount) {
          throw new AppError('Insufficient balance', StatusCode.BAD_REQUEST);
        }

        const pendingWithdrawal =
          await this.withdrawalRepository.findPendingByUserId(userId, session);

        if (pendingWithdrawal) {
          throw new AppError(
            'You already have a pending withdrawal request',
            StatusCode.BAD_REQUEST
          );
        }

        const configuration = await configurationService.getConfiguration();
        const conversionRate = configuration.conversionRate;

        await User.updateOne(
          { _id: userId },
          {
            $inc: { 'wallet.balance': -amount },
            $set: { 'wallet.updatedAt': new Date() },
          },
          { session }
        );

        const withdrawal = await this.withdrawalRepository.createWithdrawal(
          {
            userId,
            amount,
            status: WithdrawalStatus.PENDING,
            conversionRate,
            walletInfo,
          },
          session
        );

        const transaction = new Transaction({
          receiver: new mongoose.Types.ObjectId(userId),
          amount,
          type: TransactionType.WITHDRAWAL,
          metadata: {
            description: `Withdrawal request: ${amount}`,
          },
        });
        await transaction.save({ session });

        await this.notificationRepository.createNotificationsForUsers(
          [userId],
          {
            title: 'Withdrawal Request Created',
            message: `Your withdrawal request of **${amount}** has been submitted and is pending approval.`,
            type: NotificationType.INFO,
            createdBy: new mongoose.Types.ObjectId(userId),
          },
          session
        );

        return withdrawal;
      }
    );
  }

  async approveWithdrawal(
    params: ApproveWithdrawalParams
  ): Promise<WithdrawalDoc> {
    const { withdrawalId, adminId } = params;

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        const withdrawal = await this.withdrawalRepository.findById(
          withdrawalId.toString(),
          session
        );

        if (!withdrawal) {
          throw new AppError('Withdrawal not found', StatusCode.NOT_FOUND);
        }

        if (withdrawal.status !== WithdrawalStatus.PENDING) {
          throw new AppError(
            `This withdrawal request has already been ${withdrawal.status.toLowerCase()}`,
            StatusCode.BAD_REQUEST
          );
        }

        const updatedWithdrawal =
          await this.withdrawalRepository.updateWithdrawal(
            withdrawalId,
            {
              status: WithdrawalStatus.APPROVED,
              processedBy: adminId,
              processedAt: new Date(),
            },
            session
          );

        if (!updatedWithdrawal) {
          throw new AppError(
            'Unable to process withdrawal. Please try again later.',
            StatusCode.INTERNAL_SERVER_ERROR
          );
        }

        const user = await User.findById(withdrawal.userId)
          .select('+wallet personalInfo')
          .session(session || null);

        if (!user) {
          throw new AppError('User not found', StatusCode.NOT_FOUND);
        }

        await this.notificationRepository.createNotificationsForUsers(
          [withdrawal.userId],
          {
            title: 'Withdrawal Approved',
            message: `Your withdrawal request of **${withdrawal.amount}** has been approved and processed.`,
            type: NotificationType.SUCCESS,
            createdBy: adminId,
          },
          session
        );

        return updatedWithdrawal;
      }
    );
  }

  async rejectWithdrawal(
    params: RejectWithdrawalParams
  ): Promise<WithdrawalDoc> {
    const { withdrawalId, adminId, reason } = params;

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        const withdrawal = await this.withdrawalRepository.findById(
          withdrawalId.toString(),
          session
        );

        if (!withdrawal) {
          throw new AppError('Withdrawal not found', StatusCode.NOT_FOUND);
        }

        if (withdrawal.status !== WithdrawalStatus.PENDING) {
          throw new AppError(
            `This withdrawal request has already been ${withdrawal.status.toLowerCase()}`,
            StatusCode.BAD_REQUEST
          );
        }

        const user = await User.findById(withdrawal.userId)
          .select('+wallet')
          .session(session || null);

        if (!user) {
          throw new AppError('User not found', StatusCode.NOT_FOUND);
        }

        await User.updateOne(
          { _id: withdrawal.userId },
          {
            $inc: { 'wallet.balance': withdrawal.amount },
            $set: { 'wallet.updatedAt': new Date() },
          },
          { session }
        );

        const refundTransaction = new Transaction({
          receiver: new mongoose.Types.ObjectId(withdrawal.userId),
          amount: withdrawal.amount,
          type: TransactionType.REFUND,
          metadata: {
            description: `Withdrawal refund: ${withdrawal.amount}${reason ? ` - ${reason}` : ''}`,
          },
        });
        await refundTransaction.save({ session });

        const updatedWithdrawal =
          await this.withdrawalRepository.updateWithdrawal(
            withdrawalId,
            {
              status: WithdrawalStatus.REJECTED,
              processedBy: adminId,
              processedAt: new Date(),
              reason: reason || undefined,
            },
            session
          );

        if (!updatedWithdrawal) {
          throw new AppError(
            'Unable to process withdrawal. Please try again later.',
            StatusCode.INTERNAL_SERVER_ERROR
          );
        }

        const rejectionMessage = reason
          ? `Your withdrawal request of **${withdrawal.amount}** has been rejected.\n\nReason: ${reason}\n\nThe amount has been refunded to your account.`
          : `Your withdrawal request of **${withdrawal.amount}** has been rejected. The amount has been refunded to your account.`;

        await this.notificationRepository.createNotificationsForUsers(
          [withdrawal.userId],
          {
            title: 'Withdrawal Rejected',
            message: rejectionMessage,
            type: NotificationType.WARNING,
            createdBy: adminId,
          },
          session
        );

        return updatedWithdrawal;
      }
    );
  }

  async listWithdrawals(
    params: ListWithdrawalsParams
  ): Promise<PaginatedResponse<WithdrawalDoc>> {
    return this.withdrawalRepository.listWithdrawals(params);
  }
}

const withdrawalService = new WithdrawalService();
export default withdrawalService;
