import { Router } from 'express';

import { outcomeController } from '../controllers/outcome';
import { authMiddleware } from '../middlewares/auth';
import { validateZod } from '../middlewares/validation';
import { Role } from '../models/user';
import {
  createOutcomeSchema,
  deleteOutcomeSchema,
  listOutcomesSchema,
  updateOutcomeSchema,
} from '../schemas/outcome';
import { logoUpload } from '../utils/upload';

const router = Router();

// List outcomes - Public
router.get(
  '/',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(listOutcomesSchema),
  outcomeController.listOutcomes
);

// Create outcome - Admin only
router.post(
  '/',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  logoUpload.single('logo'),
  validateZod(createOutcomeSchema),
  outcomeController.createOutcome
);

// Update outcome - Admin only
router.put(
  '/:id',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  logoUpload.single('logo'),
  validateZod(updateOutcomeSchema),
  outcomeController.updateOutcome
);

// Delete outcome - Admin only
router.delete(
  '/:id',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(deleteOutcomeSchema),
  outcomeController.deleteOutcome
);

export default router;
