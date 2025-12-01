import { Router } from 'express';

import { tierController } from '../controllers/tier';
import { authMiddleware } from '../middlewares/auth';
import { validateZod } from '../middlewares/validation';
import { Role } from '../models/user';
import { listTiersSchema, updateTierSchema } from '../schemas/tier';

const router = Router();

// List tiers - Admin only
router.get(
  '/',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(listTiersSchema),
  tierController.listTiers
);

// Update tier - Admin only
router.put(
  '/:id',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(updateTierSchema),
  tierController.updateTier
);

export default router;
