import { Response } from 'express';
import mongoose from 'mongoose';

import { StatusCode } from '../enums/status-code';
import { AuthenticatedRequest } from '../middlewares/auth';
import { AppError, asyncHandler } from '../middlewares/error-handler';
import {
  CreateNotificationInput,
  DeleteNotificationInput,
  DeleteNotificationsInput,
  ListNotificationsInput,
  MarkAsReadInput,
  UpdateNotificationInput,
} from '../schemas/notification';
import notificationService, {
  CreateNotificationParams,
} from '../services/notification';
import { ApiResponse } from '../types';
import { extractPaginationOptions } from '../utils/extract';
import { transformNotification } from '../utils/notification-transform';

class NotificationController {
  createNotification = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const body = req.body as CreateNotificationInput['body'];
      const createdBy = req.user._id;

      const createParams: CreateNotificationParams = {
        userIds:
          body.userIds === 'all'
            ? 'all'
            : body.userIds.map(id => new mongoose.Types.ObjectId(id)),
        title: body.title,
        message: body.message,
        type: body.type,
        attachments: body.attachments,
        createdBy,
      };

      const result = await notificationService.createNotification(createParams);

      const response: ApiResponse = {
        success: 1,
        message: `Notification created and sent to ${result.count} user(s)`,
        data: {
          count: result.count,
        },
      };

      res.status(StatusCode.CREATED).json(response);
    }
  );

  listNotifications = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const query = req.query as unknown as ListNotificationsInput['query'];
      const userId = req.user._id;
      const isAdmin = req.user.role === 'admin';

      const paginationOptions = extractPaginationOptions(query);

      let targetUserId: mongoose.Types.ObjectId | undefined =
        new mongoose.Types.ObjectId(userId.toString());
      if (isAdmin) {
        if (query.userId) {
          targetUserId = new mongoose.Types.ObjectId(query.userId);
        } else {
          targetUserId = undefined;
        }
      }

      const filters = paginationOptions.filters || [];

      if (query.read !== undefined) {
        filters.push({
          field: 'read',
          operation: 'eq',
          value: query.read,
        });
      }

      if (query.type) {
        filters.push({
          field: 'type',
          operation: 'eq',
          value: query.type,
        });
      }

      const result = await notificationService.listNotifications({
        userId: targetUserId,
        createdBy: undefined,
        paginationOptions: {
          ...paginationOptions,
          filters: filters.length > 0 ? filters : undefined,
        },
      });

      const response: ApiResponse = {
        success: 1,
        data: {
          items: result.items.map(notification =>
            transformNotification(notification, { includeTimestamps: true })
          ),
          pagination: result.pagination,
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  listAdminNotifications = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const query = req.query as unknown as ListNotificationsInput['query'];
      const createdBy = req.user._id;

      const paginationOptions = extractPaginationOptions(query);

      const filters = paginationOptions.filters || [];

      if (query.read !== undefined) {
        filters.push({
          field: 'read',
          operation: 'eq',
          value: query.read,
        });
      }

      if (query.type) {
        filters.push({
          field: 'type',
          operation: 'eq',
          value: query.type,
        });
      }

      const result = await notificationService.listNotifications({
        userId: undefined,
        createdBy: new mongoose.Types.ObjectId(createdBy.toString()),
        paginationOptions: {
          ...paginationOptions,
          filters: filters.length > 0 ? filters : undefined,
        },
      });

      const response: ApiResponse = {
        success: 1,
        data: {
          items: result.items.map(notification =>
            transformNotification(notification, { includeTimestamps: true })
          ),
          pagination: result.pagination,
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  markAsRead = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const params = req.params as unknown as MarkAsReadInput['params'];
      const userId = req.user._id;

      await notificationService.markAsRead({
        notificationId: new mongoose.Types.ObjectId(params.id),
        userId,
      });

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  markAllAsRead = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const userId = req.user._id;

      const result = await notificationService.markAllAsRead(userId);

      const response: ApiResponse = {
        success: 1,
        message: `${result.count} notification(s) marked as read`,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  deleteNotification = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const params = req.params as unknown as DeleteNotificationInput['params'];
      const createdBy = req.user._id;

      await notificationService.deleteNotification(
        new mongoose.Types.ObjectId(params.id),
        createdBy
      );

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  deleteNotifications = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const body = req.body as DeleteNotificationsInput['body'];
      const createdBy = req.user._id;

      const notificationIds = body.notificationIds.map(
        id => new mongoose.Types.ObjectId(id)
      );

      const result = await notificationService.deleteNotifications(
        notificationIds,
        createdBy
      );

      const response: ApiResponse = {
        success: 1,
        message: `${result.count} notification(s) deleted successfully`,
        data: {
          count: result.count,
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  updateNotification = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const params = req.params as unknown as UpdateNotificationInput['params'];
      const body = req.body as UpdateNotificationInput['body'];
      const createdBy = req.user._id;

      const updated = await notificationService.updateNotification(
        new mongoose.Types.ObjectId(params.id),
        {
          title: body.title,
          message: body.message,
          type: body.type,
          attachments: body.attachments,
        },
        createdBy
      );

      const response: ApiResponse = {
        success: 1,
        data: {
          notification: transformNotification(updated, {
            includeTimestamps: true,
          }),
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  deleteMyNotification = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const params = req.params as unknown as DeleteNotificationInput['params'];
      const userId = req.user._id;

      await notificationService.softDeleteNotification(
        new mongoose.Types.ObjectId(params.id),
        userId
      );

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  deleteMyNotifications = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const body = req.body as DeleteNotificationsInput['body'];
      const userId = req.user._id;

      const notificationIds = body.notificationIds.map(
        id => new mongoose.Types.ObjectId(id)
      );

      const result = await notificationService.softDeleteNotifications(
        notificationIds,
        userId
      );

      const response: ApiResponse = {
        success: 1,
        message: `${result.count} notification(s) deleted successfully`,
        data: {
          count: result.count,
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );
}

export const notificationController = new NotificationController();
export default notificationController;
