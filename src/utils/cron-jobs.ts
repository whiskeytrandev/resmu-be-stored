import cron from 'node-cron';

import matchGroupService from '../services/match-group';
import referralCommissionService from '../services/referral-commission';
import { logger } from './logger';

export function setupReferralCommissionCronJobs(): void {
  logger.info('Setting up referral commission cron jobs');

  cron.schedule('0 * * * *', async () => {
    try {
      logger.info('Running hourly referral commission job');
      const now = new Date();
      await referralCommissionService.processHourlyCommissions(now);
      await referralCommissionService.processInsuranceCommissions(now);
      logger.info('Completed hourly referral commission job');
    } catch (error) {
      logger.error('Error in hourly referral commission job', {
        error: (error as Error).message,
        stack: (error as Error).stack,
      });
    }
  });

  cron.schedule('59 59 23 * * *', async () => {
    try {
      logger.info('Running daily referral commission job');

      const now = new Date();
      now.setUTCHours(0, 0, 0, 0);

      await referralCommissionService.processDailyCommissions(now);

      logger.info('Completed daily referral commission job', {
        processedDate: now.toISOString(),
      });
    } catch (error) {
      logger.error('Error in daily referral commission job', {
        error: (error as Error).message,
        stack: (error as Error).stack,
      });
    }
  });

  logger.info('Referral commission cron jobs set up successfully');
}

export function setupMatchGroupStatusCronJobs(): void {
  logger.info('Setting up match group status cron jobs');

  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();
      now.setSeconds(0, 0);
      logger.info('Running match group status update job', {
        timestamp: now.toISOString(),
      });
      const updatedCount =
        await matchGroupService.updateScheduledMatchGroupsToLive(now);
      if (updatedCount > 0) {
        logger.info('Completed match group status update job', {
          updatedCount,
          timestamp: now.toISOString(),
        });
      }
    } catch (error) {
      logger.error('Error in match group status update job', {
        error: (error as Error).message,
        stack: (error as Error).stack,
      });
    }
  });

  logger.info('Match group status cron jobs set up successfully');
}
