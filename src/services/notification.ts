import mongoose from 'mongoose';

import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares/error-handler';
import { Match, MatchStatus } from '../models/match';
import { MatchGroupStatus } from '../models/match-group';
import { NotificationDoc, NotificationType } from '../models/notification';
import { User } from '../models/user';
import BetRepository from '../repositories/bet';
import MatchRepository from '../repositories/match';
import NotificationRepository, {
  ListNotificationsParams,
} from '../repositories/notification';
import { PaginatedResponse } from '../types';
import { IdLike } from '../types/like';
import logger from '../utils/logger';
import {
  TransactionContext,
  TransactionWrapper,
} from '../utils/transaction-wrapper';

export interface CreateNotificationParams {
  userIds: IdLike[] | 'all';
  title: string;
  message: string;
  type: NotificationType;
  attachments?: Array<{
    url: string;
    filename: string;
    mimeType?: string;
    size?: number;
  }>;
  createdBy: IdLike;
}

export interface MarkAsReadParams {
  notificationId: IdLike;
  userId: IdLike;
}

class NotificationService {
  private notificationRepository: NotificationRepository;
  private betRepository: BetRepository;
  private matchRepository: MatchRepository;

  constructor() {
    this.notificationRepository = new NotificationRepository();
    this.betRepository = new BetRepository();
    this.matchRepository = new MatchRepository();
  }

  async createNotification(
    params: CreateNotificationParams
  ): Promise<{ count: number }> {
    const { userIds, title, message, type, attachments, createdBy } = params;

    if (!title || title.trim().length === 0) {
      throw new AppError('Title is required', StatusCode.BAD_REQUEST);
    }

    if (!message || message.trim().length === 0) {
      throw new AppError('Message is required', StatusCode.BAD_REQUEST);
    }

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        let targetUserIds: IdLike[];

        if (userIds === 'all') {
          const users = await User.find({
            role: 'user',
            'flags.isDeleted': false,
            'flags.isDisabled': false,
          })
            .select('_id')
            .session(session || null);

          targetUserIds = users.map(user => user._id);
        } else {
          if (userIds.length === 0) {
            throw new AppError(
              'At least one user ID is required',
              StatusCode.BAD_REQUEST
            );
          }

          const users = await User.find({
            _id: { $in: userIds },
            'flags.isDeleted': false,
            'flags.isDisabled': false,
          })
            .select('_id')
            .session(session || null);

          if (users.length !== userIds.length) {
            throw new AppError(
              'One or more users could not be found',
              StatusCode.BAD_REQUEST
            );
          }

          targetUserIds = users.map(user => user._id);
        }

        if (targetUserIds.length === 0) {
          throw new AppError(
            'No users available to receive this notification',
            StatusCode.BAD_REQUEST
          );
        }

        await this.notificationRepository.createNotificationsForUsers(
          targetUserIds,
          {
            title: title.trim(),
            message: message.trim(),
            type,
            attachments,
            createdBy,
          },
          session
        );

        return { count: targetUserIds.length };
      }
    );
  }

  async listNotifications(
    params: ListNotificationsParams
  ): Promise<PaginatedResponse<NotificationDoc>> {
    const excludeDeleted = !!params.userId;
    return this.notificationRepository.listNotifications({
      ...params,
      excludeDeleted,
    });
  }

  async markAsRead(params: MarkAsReadParams): Promise<boolean> {
    const { notificationId, userId } = params;

    const notification = await this.notificationRepository.findById(
      notificationId.toString(),
      true
    );

    if (!notification) {
      throw new AppError('Notification not found', StatusCode.NOT_FOUND);
    }

    if (notification.userId.toString() !== userId.toString()) {
      throw new AppError(
        'You do not have permission to mark this notification as read',
        StatusCode.FORBIDDEN
      );
    }

    const updated = await this.notificationRepository.markAsRead(
      notificationId,
      userId
    );

    return !!updated;
  }

  async markAllAsRead(userId: IdLike): Promise<{ count: number }> {
    const count = await this.notificationRepository.markAllAsRead(userId);

    return { count };
  }

  async deleteNotification(
    notificationId: IdLike,
    createdBy: IdLike
  ): Promise<boolean> {
    const notification = await this.notificationRepository.findById(
      notificationId.toString()
    );

    if (!notification) {
      throw new AppError('Notification not found', StatusCode.NOT_FOUND);
    }

    if (notification.createdBy.toString() !== createdBy.toString()) {
      throw new AppError(
        'You do not have permission to delete this notification',
        StatusCode.FORBIDDEN
      );
    }

    return await this.notificationRepository.deleteNotification(notificationId);
  }

  async softDeleteNotification(
    notificationId: IdLike,
    userId: IdLike
  ): Promise<boolean> {
    const notification = await this.notificationRepository.findById(
      notificationId.toString(),
      true
    );

    if (!notification) {
      throw new AppError('Notification not found', StatusCode.NOT_FOUND);
    }

    if (notification.userId.toString() !== userId.toString()) {
      throw new AppError(
        'You do not have permission to delete this notification',
        StatusCode.FORBIDDEN
      );
    }

    return await this.notificationRepository.softDeleteNotification(
      notificationId,
      userId
    );
  }

  async deleteNotifications(
    notificationIds: IdLike[],
    createdBy: IdLike
  ): Promise<{ count: number }> {
    if (notificationIds.length === 0) {
      throw new AppError(
        'At least one notification ID is required',
        StatusCode.BAD_REQUEST
      );
    }

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        const notifications =
          await this.notificationRepository.listNotifications({
            createdBy,
            paginationOptions: {
              page: 1,
              limit: notificationIds.length,
              filters: [
                {
                  field: '_id',
                  operation: 'in',
                  value: notificationIds,
                },
              ],
            },
          });

        if (notifications.items.length !== notificationIds.length) {
          throw new AppError(
            'One or more notifications could not be found or you do not have permission to delete them',
            StatusCode.BAD_REQUEST
          );
        }

        const count =
          await this.notificationRepository.deleteNotificationsByIds(
            notificationIds,
            session
          );

        return { count };
      }
    );
  }

  async softDeleteNotifications(
    notificationIds: IdLike[],
    userId: IdLike
  ): Promise<{ count: number }> {
    if (notificationIds.length === 0) {
      throw new AppError(
        'At least one notification ID is required',
        StatusCode.BAD_REQUEST
      );
    }

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        const notifications =
          await this.notificationRepository.listNotifications({
            userId,
            excludeDeleted: true,
            paginationOptions: {
              page: 1,
              limit: notificationIds.length,
              filters: [
                {
                  field: '_id',
                  operation: 'in',
                  value: notificationIds,
                },
              ],
            },
          });

        if (notifications.items.length !== notificationIds.length) {
          throw new AppError(
            'One or more notifications could not be found or you do not have permission to delete them',
            StatusCode.BAD_REQUEST
          );
        }

        const count = await this.notificationRepository.softDeleteNotifications(
          notificationIds,
          userId,
          session
        );

        return { count };
      }
    );
  }

  async updateNotification(
    notificationId: IdLike,
    updateData: {
      title?: string;
      message?: string;
      type?: NotificationType;
      attachments?: Array<{
        url: string;
        filename: string;
        mimeType?: string;
        size?: number;
      }>;
    },
    createdBy: IdLike
  ): Promise<NotificationDoc> {
    const notification = await this.notificationRepository.findById(
      notificationId.toString()
    );

    if (!notification) {
      throw new AppError('Notification not found', StatusCode.NOT_FOUND);
    }

    if (notification.createdBy.toString() !== createdBy.toString()) {
      throw new AppError(
        'You do not have permission to update this notification',
        StatusCode.FORBIDDEN
      );
    }

    const updatePayload: {
      title?: string;
      message?: string;
      type?: string;
      attachments?: Array<{
        url: string;
        filename: string;
        mimeType?: string;
        size?: number;
      }>;
    } = {};

    if (updateData.title !== undefined) {
      if (!updateData.title || updateData.title.trim().length === 0) {
        throw new AppError('Title cannot be empty', StatusCode.BAD_REQUEST);
      }
      updatePayload.title = updateData.title.trim();
    }

    if (updateData.message !== undefined) {
      if (!updateData.message || updateData.message.trim().length === 0) {
        throw new AppError('Message cannot be empty', StatusCode.BAD_REQUEST);
      }
      updatePayload.message = updateData.message.trim();
    }

    if (updateData.type !== undefined) {
      updatePayload.type = updateData.type;
    }

    if (updateData.attachments !== undefined) {
      updatePayload.attachments = updateData.attachments;
    }

    if (Object.keys(updatePayload).length === 0) {
      throw new AppError(
        'At least one field must be provided for update',
        StatusCode.BAD_REQUEST
      );
    }

    const updated = await this.notificationRepository.updateNotification(
      notificationId,
      updatePayload
    );

    if (!updated) {
      throw new AppError(
        'Failed to update notification',
        StatusCode.INTERNAL_SERVER_ERROR
      );
    }

    return updated;
  }

  async notifyNewMatchGroup(
    matchGroupId: IdLike,
    matchGroupTitle: string,
    createdBy: IdLike,
    session?: mongoose.ClientSession
  ): Promise<void> {
    try {
      const users = await User.find({
        role: 'user',
        'flags.isDeleted': false,
        'flags.isDisabled': false,
      })
        .select('_id')
        .session(session || null);

      if (users.length === 0) {
        return;
      }

      const userIds = users.map(user => user._id);

      await this.notificationRepository.createNotificationsForUsers(
        userIds,
        {
          title: 'New Match Group Available',
          message: `A new match group has been created: **${matchGroupTitle}**\n\nPlace your bets now!`,
          type: NotificationType.INFO,
          createdBy,
        },
        session
      );
    } catch (error) {
      logger.logError({
        message: (error as Error).message,
        stack: (error as Error).stack,
      });
    }
  }

  async notifyMatchResult(
    matchId: IdLike,
    matchTitle: string,
    scores: string,
    createdBy: IdLike,
    session?: mongoose.ClientSession
  ): Promise<void> {
    try {
      const bets = await this.betRepository.findByMatchGroupId(
        [matchId],
        session
      );

      if (bets.length === 0) {
        return;
      }

      const userIds = [...new Set(bets.map(bet => bet.userId))];

      await this.notificationRepository.createNotificationsForUsers(
        userIds,
        {
          title: 'Match Result Available',
          message: `Match result for **${matchTitle}**: ${scores}\n\nCheck your bet status!`,
          type: NotificationType.INFO,
          createdBy,
        },
        session
      );
    } catch (error) {
      logger.logError({
        message: (error as Error).message,
        stack: (error as Error).stack,
      });
    }
  }

  async notifyMatchStatusChange(
    matchId: IdLike,
    matchTitle: string,
    oldStatus: MatchStatus,
    newStatus: MatchStatus,
    createdBy: IdLike,
    session?: mongoose.ClientSession
  ): Promise<void> {
    try {
      if (oldStatus === newStatus) {
        return;
      }

      const bets = await this.betRepository.findByMatchGroupId(
        [matchId],
        session
      );

      if (bets.length === 0) {
        return;
      }

      const userIds = [...new Set(bets.map(bet => bet.userId))];

      const statusMessages: Record<string, string> = {
        [MatchStatus.LIVE]: 'is now **LIVE**',
        [MatchStatus.FINISHED]: 'has **FINISHED**',
        [MatchStatus.CANCELLED]: 'has been **CANCELLED**',
        [MatchStatus.POSTPONED]: 'has been **POSTPONED**',
      };

      const message =
        statusMessages[newStatus] || `status changed to **${newStatus}**`;

      await this.notificationRepository.createNotificationsForUsers(
        userIds,
        {
          title: 'Match Status Updated',
          message: `Match **${matchTitle}** ${message}.`,
          type:
            newStatus === MatchStatus.CANCELLED
              ? NotificationType.WARNING
              : NotificationType.INFO,
          createdBy,
        },
        session
      );
    } catch (error) {
      logger.logError({
        message: (error as Error).message,
        stack: (error as Error).stack,
      });
    }
  }

  async notifyMatchGroupStatusChange(
    matchGroupId: IdLike,
    matchGroupTitle: string,
    oldStatus: MatchGroupStatus,
    newStatus: MatchGroupStatus,
    createdBy: IdLike,
    session?: mongoose.ClientSession
  ): Promise<void> {
    try {
      if (oldStatus === newStatus) {
        return;
      }

      const matchGroupObjectId =
        typeof matchGroupId === 'string'
          ? new mongoose.Types.ObjectId(matchGroupId)
          : matchGroupId;

      const result = await Match.aggregate([
        {
          $match: { groupId: matchGroupObjectId },
        },
        {
          $lookup: {
            from: 'bets',
            let: { matchId: '$_id' },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $in: ['$$matchId', '$details.matchId'],
                  },
                },
              },
              {
                $project: {
                  userId: 1,
                },
              },
            ],
            as: 'bets',
          },
        },
        {
          $unwind: '$bets',
        },
        {
          $group: {
            _id: '$bets.userId',
          },
        },
      ]).session(session || null);

      if (result.length === 0) {
        return;
      }

      const userIds = result.map(r => r._id);

      const statusMessages: Record<string, string> = {
        [MatchGroupStatus.LIVE]: 'is now **LIVE**',
        [MatchGroupStatus.FINISHED]: 'has **FINISHED**',
        [MatchGroupStatus.CANCELLED]: 'has been **CANCELLED**',
        [MatchGroupStatus.POSTPONED]: 'has been **POSTPONED**',
      };

      const message =
        statusMessages[newStatus] || `status changed to **${newStatus}**`;

      await this.notificationRepository.createNotificationsForUsers(
        userIds,
        {
          title: 'Match Group Status Updated',
          message: `Match Group **${matchGroupTitle}** ${message}.`,
          type:
            newStatus === MatchGroupStatus.CANCELLED
              ? NotificationType.WARNING
              : newStatus === MatchGroupStatus.FINISHED
                ? NotificationType.SUCCESS
                : NotificationType.INFO,
          createdBy,
        },
        session
      );
    } catch (error) {
      logger.logError({
        message: (error as Error).message,
        stack: (error as Error).stack,
      });
    }
  }

  async notifyProfileUpdated(
    userId: IdLike,
    changes: Record<string, { old: unknown; new: unknown }>,
    createdBy: IdLike,
    session?: mongoose.ClientSession
  ): Promise<void> {
    try {
      const changeMessages: string[] = [];

      if (changes.firstName) {
        changeMessages.push(
          `- First Name: **${changes.firstName.old}** → **${changes.firstName.new}**`
        );
      }

      if (changes.lastName) {
        changeMessages.push(
          `- Last Name: **${changes.lastName.old}** → **${changes.lastName.new}**`
        );
      }

      if (changes.dateOfBirth) {
        changeMessages.push(
          `- Date of Birth: **${changes.dateOfBirth.old}** → **${changes.dateOfBirth.new}**`
        );
      }

      if (changeMessages.length === 0) {
        return;
      }

      await this.notificationRepository.createNotificationsForUsers(
        [userId],
        {
          title: 'Profile Updated by Admin',
          message: `Your profile has been updated by an administrator:\n\n${changeMessages.join('\n')}`,
          type: NotificationType.WARNING,
          createdBy,
        },
        session
      );
    } catch (error) {
      logger.logError({
        message: (error as Error).message,
        stack: (error as Error).stack,
      });
    }
  }

  async notifyUserRegistered(
    referrerId: IdLike,
    newUserEmail: string,
    newUserName: string,
    rewardAmount: number,
    session?: mongoose.ClientSession
  ): Promise<void> {
    try {
      const rewardMessage =
        rewardAmount > 0
          ? `\n\nYou have received a referral bonus of **${rewardAmount}** points!`
          : '';

      await this.notificationRepository.createNotificationsForUsers(
        [referrerId],
        {
          title: 'New User Registered with Your Invite Code',
          message: `**${newUserName}** (${newUserEmail}) has successfully registered using your invite code.${rewardMessage}`,
          type: NotificationType.SUCCESS,
          createdBy: referrerId,
        },
        session
      );
    } catch (error) {
      logger.logError({
        message: (error as Error).message,
        stack: (error as Error).stack,
      });
    }
  }
}

const notificationService = new NotificationService();
export default notificationService;
