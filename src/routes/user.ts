import { Router } from 'express';

import { userController } from '../controllers/user';
import { authMiddleware } from '../middlewares/auth';
import { validateZod } from '../middlewares/validation';
import { Role } from '../models/user';
import {
  createUserSchema,
  deleteUserSchema,
  getDailyStatisticsSchema,
  getReferreeCommissionStatisticsSchema,
  getReferreeStatisticsSchema,
  getUserRevenueStatisticsSchema,
  getUserSchema,
  getUserStatisticsSchema,
  listUsersSchema,
  updateUserSchema,
} from '../schemas/user';

const router = Router();

// Get daily statistics - Authenticated users only (before admin middleware)
router.get(
  '/me/daily-statistics',
  authMiddleware.authenticate,
  validateZod(getDailyStatisticsSchema),
  userController.getDailyStatistics
);

// Get revenue statistics - Authenticated users only (before admin middleware)
router.get(
  '/me/revenue-statistics',
  authMiddleware.authenticate,
  validateZod(getUserRevenueStatisticsSchema),
  userController.getUserRevenueStatistics
);

// Get referree commission statistics - Authenticated users only (before admin middleware)
router.get(
  '/me/referree-commission-statistics',
  authMiddleware.authenticate,
  validateZod(getReferreeCommissionStatisticsSchema),
  userController.getReferreeCommissionStatistics
);

// Get referree statistics - Authenticated users only (before admin middleware)
router.get(
  '/me/referree-statistics',
  authMiddleware.authenticate,
  validateZod(getReferreeStatisticsSchema),
  userController.getReferreeStatistics
);

// All routes below require Admin authentication
router.use(authMiddleware.authenticate);
router.use(authMiddleware.authorize(Role.ADMIN));

// Create user - Admin only
router.post('/', validateZod(createUserSchema), userController.createUser);

// List users - Admin only
router.get('/', validateZod(listUsersSchema), userController.listUsers);

// Get user statistics - Admin only
router.get(
  '/statistics',
  validateZod(getUserStatisticsSchema),
  userController.getStatistics
);

// Get user by ID - Admin only
router.get('/:id', validateZod(getUserSchema), userController.getUser);

// Update user - Admin only
router.put('/:id', validateZod(updateUserSchema), userController.updateUser);

// Delete user (soft delete) - Admin only
router.delete('/:id', validateZod(deleteUserSchema), userController.deleteUser);

export default router;
