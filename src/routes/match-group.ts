import { Router } from 'express';

import { matchGroupController } from '../controllers/match-group';
import { authMiddleware } from '../middlewares/auth';
import { validateZod } from '../middlewares/validation';
import { Role } from '../models/user';
import {
  createMatchGroupSchema,
  deleteMatchGroupSchema,
  deleteMatchSchema,
  getMatchGroupDetailSchema,
  getMatchGroupStatisticsSchema,
  getMatchParticipantsSchema,
  listMatchGroupsSchema,
  updateMatchGroupSchema,
  updateMatchScoreSchema,
  updateMatchStatusSchema,
} from '../schemas/match-group';

const router = Router();

// List match groups - Authenticated users only
router.get(
  '/',
  authMiddleware.authenticate,
  validateZod(listMatchGroupsSchema),
  matchGroupController.listMatchGroups
);

// Get match group statistics - Authenticated users only
router.get(
  '/statistics',
  authMiddleware.authenticate,
  validateZod(getMatchGroupStatisticsSchema),
  matchGroupController.getStatistics
);

// Get match participants - Authenticated users only
router.get(
  '/matches/:id/participants',
  authMiddleware.authenticate,
  validateZod(getMatchParticipantsSchema),
  matchGroupController.getMatchParticipants
);

// Get match group detail - Authenticated users only (must be after /matches/:id routes)
router.get(
  '/:id',
  authMiddleware.authenticate,
  validateZod(getMatchGroupDetailSchema),
  matchGroupController.getMatchGroupDetail
);

// Create match group - Admin only
router.post(
  '/',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(createMatchGroupSchema),
  matchGroupController.createMatchGroup
);

// Update match group - Admin only
router.put(
  '/:id',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(updateMatchGroupSchema),
  matchGroupController.updateMatchGroup
);

// Delete match group - Admin only
router.delete(
  '/:id',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(deleteMatchGroupSchema),
  matchGroupController.deleteMatchGroup
);

// Match operations - Admin only
// Update match status
router.put(
  '/matches/:id/status',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(updateMatchStatusSchema),
  matchGroupController.updateMatchStatus
);

// Update match score
router.put(
  '/matches/:id/score',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(updateMatchScoreSchema),
  matchGroupController.updateMatchScore
);

// Delete match (soft delete)
router.delete(
  '/matches/:id',
  authMiddleware.authenticate,
  authMiddleware.authorize(Role.ADMIN),
  validateZod(deleteMatchSchema),
  matchGroupController.deleteMatch
);

export default router;
