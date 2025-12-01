import { Router } from 'express';

import { notificationController } from '../controllers/notification';
import { authMiddleware } from '../middlewares/auth';
import { validateZod } from '../middlewares/validation';
import { Role } from '../models/user';
import {
  createNotificationSchema,
  deleteNotificationSchema,
  deleteNotificationsSchema,
  listNotificationsSchema,
  markAsReadSchema,
  updateNotificationSchema,
} from '../schemas/notification';

const router = Router();

// Admin routes - Create and delete notifications
router.post(
  '/',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(createNotificationSchema),
  notificationController.createNotification
);

router.delete(
  '/:id',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(deleteNotificationSchema),
  notificationController.deleteNotification
);

router.delete(
  '/',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(deleteNotificationsSchema),
  notificationController.deleteNotifications
);

router.put(
  '/:id',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(updateNotificationSchema),
  notificationController.updateNotification
);

// Admin routes - List notifications created by admin
router.get(
  '/',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(listNotificationsSchema),
  notificationController.listAdminNotifications
);

// User routes - List and mark as read
router.get(
  '/me',
  authMiddleware.authenticate,
  validateZod(listNotificationsSchema),
  notificationController.listNotifications
);

router.patch(
  '/:id/read',
  authMiddleware.authenticate,
  validateZod(markAsReadSchema),
  notificationController.markAsRead
);

router.patch(
  '/read-all',
  authMiddleware.authenticate,
  notificationController.markAllAsRead
);

// User routes - Delete notifications (soft delete)
router.delete(
  '/me/:id',
  authMiddleware.authenticate,
  validateZod(deleteNotificationSchema),
  notificationController.deleteMyNotification
);

router.delete(
  '/me',
  authMiddleware.authenticate,
  validateZod(deleteNotificationsSchema),
  notificationController.deleteMyNotifications
);

export default router;
