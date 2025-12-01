import { Router } from 'express';

import { groupController } from '../controllers/group';
import { authMiddleware } from '../middlewares/auth';
import { validateZod } from '../middlewares/validation';
import { Role } from '../models/user';
import {
  assignUserToGroupSchema,
  getReferrerGroupsSchema,
} from '../schemas/group';

const router = Router();

router.get(
  '/referrer/:referreeId',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(getReferrerGroupsSchema),
  groupController.getReferrerGroups
);

router.put(
  '/assign/:userId',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(assignUserToGroupSchema),
  groupController.assignUserToGroup
);

export default router;
