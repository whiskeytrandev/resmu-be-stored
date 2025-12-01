import { Router } from 'express';

import { transactionController } from '../controllers/transaction';
import { advancedRateLimit } from '../middlewares/advanced-rate-limit';
import { authMiddleware } from '../middlewares/auth';
import { validateZod } from '../middlewares/validation';
import {
  getTransactionStatisticsSchema,
  transferSchema,
} from '../schemas/transaction';

const router = Router();

router.get(
  '/statistics',
  authMiddleware.authenticate,
  validateZod(getTransactionStatisticsSchema),
  transactionController.getStatistics
);

router.post(
  '/transfer',
  authMiddleware.authenticate,
  advancedRateLimit.create({
    windowMs: 1000, // 1 second
    maxRequests: 1,
    message:
      'Too many transfer requests. Please wait 1 second before trying again.',
  }),
  validateZod(transferSchema),
  transactionController.transfer
);

export default router;
