import mongoose from 'mongoose';

import { Notification, NotificationDoc } from '../models/notification';
import { PaginatedResponse, PaginationOptions } from '../types';
import { IdLike } from '../types/like';
import { combineFilters, extractSortFromFilters } from '../utils/sort';

export interface ListNotificationsParams {
  userId?: IdLike;
  createdBy?: IdLike;
  paginationOptions: PaginationOptions;
  excludeDeleted?: boolean;
}

class NotificationRepository {
  constructor() {}

  async findById(
    notificationId: string,
    excludeDeleted = false
  ): Promise<NotificationDoc | null> {
    const filter: Record<string, unknown> = { _id: notificationId };
    if (excludeDeleted) {
      filter['flags.isDeleted'] = false;
    }
    return Notification.findOne(filter);
  }

  async createNotification(
    notificationData: {
      userId: IdLike;
      title: string;
      message: string;
      type: string;
      attachments?: Array<{
        url: string;
        filename: string;
        mimeType?: string;
        size?: number;
      }>;
      createdBy: IdLike;
    },
    session?: mongoose.ClientSession
  ): Promise<NotificationDoc> {
    const notification = new Notification(notificationData);
    await notification.save({ session });
    return notification;
  }

  async createNotificationsForUsers(
    userIds: IdLike[],
    notificationData: {
      title: string;
      message: string;
      type: string;
      attachments?: Array<{
        url: string;
        filename: string;
        mimeType?: string;
        size?: number;
      }>;
      createdBy: IdLike;
    },
    session?: mongoose.ClientSession
  ): Promise<NotificationDoc[]> {
    const notifications = userIds.map(userId => ({
      ...notificationData,
      userId,
      flags: {
        isDeleted: false,
      },
    }));

    const createdNotifications = await Notification.insertMany(notifications, {
      session,
    });

    return createdNotifications;
  }

  async listNotifications(
    params: ListNotificationsParams
  ): Promise<PaginatedResponse<NotificationDoc>> {
    const {
      userId,
      createdBy,
      paginationOptions,
      excludeDeleted = false,
    } = params;
    const { page, limit } = paginationOptions;

    let filter: Record<string, unknown> = {};

    if (userId) {
      filter.userId = userId;
    }

    if (createdBy) {
      filter.createdBy = createdBy;
    }

    if (excludeDeleted) {
      filter['flags.isDeleted'] = false;
    }

    filter = combineFilters(filter, paginationOptions);

    const sort = extractSortFromFilters(paginationOptions.filters);
    if (Object.keys(sort).length === 0) {
      sort.createdAt = -1;
    }

    const skip = (page - 1) * limit;

    const [items, totalItems] = await Promise.all([
      Notification.find(filter).sort(sort).skip(skip).limit(limit),
      Notification.countDocuments(filter),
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

  async markAsRead(
    notificationId: IdLike,
    userId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<NotificationDoc | null> {
    const notification = await Notification.findOneAndUpdate(
      {
        _id: notificationId,
        userId,
        'flags.isDeleted': false,
      },
      {
        $set: { read: true },
      },
      {
        new: true,
        session,
      }
    );

    return notification;
  }

  async markAllAsRead(
    userId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<number> {
    const result = await Notification.updateMany(
      {
        userId,
        read: false,
        'flags.isDeleted': false,
      },
      {
        $set: { read: true },
      },
      {
        session,
      }
    );

    return result.modifiedCount;
  }

  async deleteNotification(
    notificationId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<boolean> {
    const result = await Notification.deleteOne(
      { _id: notificationId },
      { session }
    );

    return result.deletedCount > 0;
  }

  async deleteNotificationsByCreatedBy(
    createdBy: IdLike,
    session?: mongoose.ClientSession
  ): Promise<number> {
    const result = await Notification.deleteMany({ createdBy }, { session });

    return result.deletedCount;
  }

  async deleteNotificationsByIds(
    notificationIds: IdLike[],
    session?: mongoose.ClientSession
  ): Promise<number> {
    const result = await Notification.deleteMany(
      { _id: { $in: notificationIds } },
      { session }
    );

    return result.deletedCount;
  }

  async updateNotification(
    notificationId: IdLike,
    updateData: {
      title?: string;
      message?: string;
      type?: string;
      attachments?: Array<{
        url: string;
        filename: string;
        mimeType?: string;
        size?: number;
      }>;
    },
    session?: mongoose.ClientSession
  ): Promise<NotificationDoc | null> {
    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId },
      {
        $set: updateData,
      },
      {
        new: true,
        session,
      }
    );

    return notification;
  }

  async softDeleteNotification(
    notificationId: IdLike,
    userId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<boolean> {
    const result = await Notification.updateOne(
      {
        _id: notificationId,
        userId,
        'flags.isDeleted': false,
      },
      {
        $set: { 'flags.isDeleted': true },
      },
      {
        session,
      }
    );

    return result.modifiedCount > 0;
  }

  async softDeleteNotifications(
    notificationIds: IdLike[],
    userId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<number> {
    const result = await Notification.updateMany(
      {
        _id: { $in: notificationIds },
        userId,
        'flags.isDeleted': false,
      },
      {
        $set: { 'flags.isDeleted': true },
      },
      {
        session,
      }
    );

    return result.modifiedCount;
  }
}

export default NotificationRepository;
