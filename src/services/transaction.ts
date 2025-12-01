import mongoose from 'mongoose';

import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares/error-handler';
import { NotificationType } from '../models/notification';
import {
  Transaction,
  TransactionDoc,
  TransactionType,
} from '../models/transaction';
import { User } from '../models/user';
import TransactionRepository, {
  GetTransactionStatisticsParams,
  TransactionStatistic,
} from '../repositories/transaction';
import {
  TransactionContext,
  TransactionWrapper,
} from '../utils/transaction-wrapper';
import notificationService from './notification';

export interface TransferParams {
  senderId: string;
  receiverId: string;
  amount: number;
  description?: string;
}

export interface TransferResult {
  transferOut: TransactionDoc;
  transferIn: TransactionDoc;
  senderBalance: number;
  receiverBalance: number;
}

class TransactionService {
  private transactionRepository: TransactionRepository;

  constructor() {
    this.transactionRepository = new TransactionRepository();
  }

  async transfer(params: TransferParams): Promise<TransferResult> {
    const { senderId, receiverId, amount, description } = params;

    if (senderId === receiverId) {
      throw new AppError('Cannot transfer to yourself', StatusCode.BAD_REQUEST);
    }

    if (amount <= 0) {
      throw new AppError(
        'Transfer amount must be greater than 0',
        StatusCode.BAD_REQUEST
      );
    }

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        const sender = await User.findById(senderId)
          .select('+wallet')
          .session(session || null);

        if (!sender) {
          throw new AppError('Sender not found', StatusCode.NOT_FOUND);
        }

        if (sender.flags.isDeleted || sender.flags.isDisabled) {
          throw new AppError(
            'Sender account is not active',
            StatusCode.BAD_REQUEST
          );
        }

        const receiver = await User.findById(receiverId)
          .select('+wallet')
          .session(session || null);

        if (!receiver) {
          throw new AppError('Receiver not found', StatusCode.NOT_FOUND);
        }

        if (receiver.flags.isDeleted || receiver.flags.isDisabled) {
          throw new AppError(
            'Receiver account is not active',
            StatusCode.BAD_REQUEST
          );
        }

        if (sender.wallet.balance < amount) {
          throw new AppError('Insufficient balance', StatusCode.BAD_REQUEST);
        }

        const senderObjectId = new mongoose.Types.ObjectId(senderId);
        const receiverObjectId = new mongoose.Types.ObjectId(receiverId);

        await User.updateOne(
          { _id: senderId },
          {
            $inc: { 'wallet.balance': -amount },
            $set: { 'wallet.updatedAt': new Date() },
          },
          { session }
        );

        await User.updateOne(
          { _id: receiverId },
          {
            $inc: { 'wallet.balance': amount },
            $set: { 'wallet.updatedAt': new Date() },
          },
          { session }
        );

        const transferOutDescription = description
          ? `Transfer to ${receiver.personalInfo.firstName}${receiver.personalInfo.lastName ? ` ${receiver.personalInfo.lastName}` : ''}: ${description}`
          : `Transfer to ${receiver.personalInfo.firstName}${receiver.personalInfo.lastName ? ` ${receiver.personalInfo.lastName}` : ''}`;

        const transferInDescription = description
          ? `Transfer from ${sender.personalInfo.firstName}${sender.personalInfo.lastName ? ` ${sender.personalInfo.lastName}` : ''}: ${description}`
          : `Transfer from ${sender.personalInfo.firstName}${sender.personalInfo.lastName ? ` ${sender.personalInfo.lastName}` : ''}`;

        const transferOut = new Transaction({
          sender: senderObjectId,
          receiver: senderObjectId,
          amount: -amount,
          type: TransactionType.TRANSFER_OUT,
          metadata: {
            description: transferOutDescription,
          },
        });
        await transferOut.save({ session });

        const transferIn = new Transaction({
          sender: senderObjectId,
          receiver: receiverObjectId,
          amount,
          type: TransactionType.TRANSFER_IN,
          metadata: {
            description: transferInDescription,
          },
        });
        await transferIn.save({ session });

        const updatedSender = await User.findById(senderId)
          .select('+wallet')
          .session(session || null);
        const updatedReceiver = await User.findById(receiverId)
          .select('+wallet')
          .session(session || null);

        await notificationService.createNotification({
          userIds: [receiverId],
          title: 'Money Received',
          message: `You have received **${amount}** from **${sender.personalInfo.firstName}${sender.personalInfo.lastName ? ` ${sender.personalInfo.lastName}` : ''}**${description ? `\n\nNote: ${description}` : ''}`,
          type: NotificationType.SUCCESS,
          createdBy: new mongoose.Types.ObjectId(senderId),
        });

        return {
          transferOut,
          transferIn,
          senderBalance: updatedSender!.wallet.balance,
          receiverBalance: updatedReceiver!.wallet.balance,
        };
      }
    );
  }

  async getTransactionStatistics(
    params: GetTransactionStatisticsParams
  ): Promise<TransactionStatistic[]> {
    const { startDate, endDate } = params;

    if (endDate < startDate) {
      throw new AppError(
        'End date must be on or after the start date',
        StatusCode.BAD_REQUEST
      );
    }

    return this.transactionRepository.getTransactionStatistics(params);
  }
}

const transactionService = new TransactionService();
export default transactionService;
