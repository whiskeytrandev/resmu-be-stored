import { Router } from 'express';

import { StatusCode } from '../enums/status-code';
import { ApiResponse } from '../types';
import authRoutes from './auth';
import betRoutes from './bet';
import configurationRoutes from './configuration';
import groupRoutes from './group';
import matchGroupRoutes from './match-group';
import notificationRoutes from './notification';
import outcomeRoutes from './outcome';
import referralRoutes from './referral';
import tierRoutes from './tier';
import transactionRoutes from './transaction';
import userRoutes from './user';
import withdrawalRoutes from './withdrawal';

const router = Router();

// Health check endpoint
router.get('/health', (req, res) => {
  const response: ApiResponse = {
    success: 1,
    data: {
      uptime: process.uptime(),

      environment: process.env.NODE_ENV || 'development',
    },
  };

  res.status(StatusCode.OK).json(response);
});

// API routes
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/groups', groupRoutes);
router.use('/tiers', tierRoutes);
router.use('/match-groups', matchGroupRoutes);
router.use('/bets', betRoutes);
router.use('/referrals', referralRoutes);
router.use('/outcomes', outcomeRoutes);
router.use('/configurations', configurationRoutes);
router.use('/notifications', notificationRoutes);
router.use('/transactions', transactionRoutes);
router.use('/withdrawals', withdrawalRoutes);

export default router;
