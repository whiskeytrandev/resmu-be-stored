import { Router } from 'express';

import { referralController } from '../controllers/referral';
import { authMiddleware } from '../middlewares/auth';
import { validateZod } from '../middlewares/validation';
import { Role } from '../models/user';
import {
  listReferredUsersByReferrerSchema,
  listReferredUsersSchema,
} from '../schemas/referral';

const router = Router();

router.get(
  '/referrees',
  authMiddleware.authenticate,
  validateZod(listReferredUsersSchema),
  referralController.getReferredUsers
);

router.get(
  '/referreer/:referrerId/referrees',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(listReferredUsersByReferrerSchema),
  referralController.getReferredUsersByReferrer
);

export default router;
