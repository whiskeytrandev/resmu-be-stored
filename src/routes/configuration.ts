import { Router } from 'express';

import { configurationController } from '../controllers/configuration';
import { authMiddleware } from '../middlewares/auth';
import { validateZod } from '../middlewares/validation';
import { Role } from '../models/user';
import {
  getConfigurationSchema,
  updateConfigurationSchema,
} from '../schemas/configuration';

const router = Router();

router.get(
  '/',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(getConfigurationSchema),
  configurationController.getConfiguration
);

router.put(
  '/',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(updateConfigurationSchema),
  configurationController.updateConfiguration
);

export default router;
