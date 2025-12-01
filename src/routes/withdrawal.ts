import { Router } from 'express';

import { withdrawalController } from '../controllers/withdrawal';
import { advancedRateLimit } from '../middlewares/advanced-rate-limit';
import { authMiddleware } from '../middlewares/auth';
import { validateZod } from '../middlewares/validation';
import { Role } from '../models/user';
import {
  approveWithdrawalSchema,
  createWithdrawalSchema,
  listWithdrawalsSchema,
  rejectWithdrawalSchema,
} from '../schemas/withdrawal';

const router = Router();

router.post(
  '/',
  authMiddleware.authenticate,
  advancedRateLimit.create({
    windowMs: 1000, // 1 second
    maxRequests: 1,
    message:
      'Too many withdrawal requests. Please wait 1 second before trying again.',
  }),
  validateZod(createWithdrawalSchema),
  withdrawalController.createWithdrawal
);

router.get(
  '/',
  authMiddleware.authenticate,
  validateZod(listWithdrawalsSchema),
  withdrawalController.listWithdrawals
);

router.put(
  '/:id/approve',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(approveWithdrawalSchema),
  withdrawalController.approveWithdrawal
);

router.put(
  '/:id/reject',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(rejectWithdrawalSchema),
  withdrawalController.rejectWithdrawal
);

export default router;
