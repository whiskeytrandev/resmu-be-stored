import { Router } from 'express';

import { betController } from '../controllers/bet';
import { authMiddleware } from '../middlewares/auth';
import { validateZod } from '../middlewares/validation';
import { createBetSchema, listBetsSchema } from '../schemas/bet';

const router = Router();

router.post(
  '/',
  authMiddleware.authenticate,
  validateZod(createBetSchema),
  betController.createBet
);

router.get(
  '/me/history',
  authMiddleware.authenticate,
  validateZod(listBetsSchema),
  betController.listBets
);

export default router;
