import mongoose from 'mongoose';

import { BetDoc } from '../models/bet';
import { MatchGroupDoc, MatchGroupStatus } from '../models/match-group';
import { NotificationType } from '../models/notification';
import { ReferralCommissionType } from '../models/referral-commission';
import { TierDoc } from '../models/tier';
import { TransactionType } from '../models/transaction';
import { Transaction } from '../models/transaction';
import { User } from '../models/user';
import BetRepository from '../repositories/bet';
import MatchRepository from '../repositories/match';
import MatchGroupRepository from '../repositories/match-group';
import ReferralRepository from '../repositories/referral';
import ReferralCommissionRepository from '../repositories/referral-commission';
import TierRepository from '../repositories/tier';
import { IdLike } from '../types/like';
import { logger } from '../utils/logger';
import {
  TransactionContext,
  TransactionWrapper,
} from '../utils/transaction-wrapper';
import notificationService from './notification';

class ReferralCommissionService {
  private referralCommissionRepository: ReferralCommissionRepository;
  private referralRepository: ReferralRepository;
  private betRepository: BetRepository;
  private matchGroupRepository: MatchGroupRepository;
  private matchRepository: MatchRepository;
  private tierRepository: TierRepository;

  constructor() {
    this.referralCommissionRepository = new ReferralCommissionRepository();
    this.referralRepository = new ReferralRepository();
    this.betRepository = new BetRepository();
    this.matchGroupRepository = new MatchGroupRepository();
    this.matchRepository = new MatchRepository();
    this.tierRepository = new TierRepository();
  }

  private async getReferrerTier(referrerId: IdLike): Promise<TierDoc | null> {
    const referrerObjectId =
      typeof referrerId === 'string'
        ? new mongoose.Types.ObjectId(referrerId)
        : referrerId;

    const result = await User.aggregate([
      {
        $match: { _id: referrerObjectId },
      },
      {
        $lookup: {
          from: 'tiers',
          localField: 'tierId',
          foreignField: '_id',
          as: 'tier',
        },
      },
      {
        $unwind: {
          path: '$tier',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          tier: 1,
        },
      },
    ]);

    if (!result || result.length === 0 || !result[0].tier) {
      return null;
    }

    return result[0].tier as TierDoc;
  }

  private async getReferrerTiersBatch(
    referrerIds: IdLike[]
  ): Promise<Map<IdLike, TierDoc | null>> {
    if (referrerIds.length === 0) {
      return new Map();
    }

    const referrerObjectIds = referrerIds.map(id =>
      typeof id === 'string' ? new mongoose.Types.ObjectId(id) : id
    );

    const result = await User.aggregate([
      {
        $match: { _id: { $in: referrerObjectIds } },
      },
      {
        $lookup: {
          from: 'tiers',
          localField: 'tierId',
          foreignField: '_id',
          as: 'tier',
        },
      },
      {
        $unwind: {
          path: '$tier',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          _id: 1,
          tier: 1,
        },
      },
    ]);

    const tierMap = new Map<IdLike, TierDoc | null>();

    // Create a map from normalized string key to original referrerId for matching
    const referrerIdStringMap = new Map<string, IdLike>();
    for (const referrerId of referrerIds) {
      const key = referrerId.toString();
      if (!referrerIdStringMap.has(key)) {
        referrerIdStringMap.set(key, referrerId);
      }
    }

    // Set tier data using the original referrerId as key (for consistent lookup)
    for (const item of result) {
      const key = item._id.toString();
      const originalReferrerId = referrerIdStringMap.get(key);
      if (originalReferrerId) {
        tierMap.set(originalReferrerId, item.tier || null);
      }
    }

    // Ensure all referrerIds are in the map (set null for missing ones)
    for (const referrerId of referrerIds) {
      if (!tierMap.has(referrerId)) {
        tierMap.set(referrerId, null);
      }
    }

    return tierMap;
  }

  private getTierCommissionValues(tier: TierDoc | null): {
    hourlyPerReferree: number;
    specificInsurance: number;
    fullCoverageInsurance: number;
    bothInsurance: number;
    dailyLimit: number;
  } {
    if (!tier || !tier.referralCommission) {
      return {
        hourlyPerReferree: 0,
        specificInsurance: 0,
        fullCoverageInsurance: 0,
        bothInsurance: 0,
        dailyLimit: 0,
      };
    }

    return {
      hourlyPerReferree: tier.referralCommission.hourlyPerReferree ?? 0,
      specificInsurance: tier.referralCommission.specificInsurance ?? 0,
      fullCoverageInsurance: tier.referralCommission.fullCoverageInsurance ?? 0,
      bothInsurance: tier.referralCommission.bothInsurance ?? 0,
      dailyLimit: tier.referralCommission.dailyLimit ?? 0,
    };
  }

  async processHourlyCommissions(hour: Date): Promise<void> {
    const date = new Date(hour);
    date.setUTCMinutes(0, 0, 0);

    logger.info('Processing hourly referral commissions', {
      hour: date.toISOString(),
    });

    const allReferrals = await this.referralRepository.findAll();

    logger.info('Loaded referrals from database', {
      totalReferrals: allReferrals.length,
    });

    const referrerMap = new Map<string, IdLike[]>();
    const referrerIdMap = new Map<string, IdLike>();

    for (const referral of allReferrals) {
      const referrerId = referral.referrerId;
      const referrerIdKey = referrerId.toString();

      // Store original referrerId for later use
      if (!referrerIdMap.has(referrerIdKey)) {
        referrerIdMap.set(referrerIdKey, referrerId);
      }

      if (!referrerMap.has(referrerIdKey)) {
        referrerMap.set(referrerIdKey, []);
      }
      referrerMap.get(referrerIdKey)!.push(referral.referreeId);
    }

    logger.info('Grouped referrals by referrer', {
      totalReferrers: referrerMap.size,
      referrerCounts: Array.from(referrerMap.entries()).map(([key, refs]) => ({
        referrerId: key,
        count: refs.length,
      })),
    });

    // Convert back to original IdLike format for consistency
    const referrerIds = Array.from(referrerIdMap.values());
    const tierMap = await this.getReferrerTiersBatch(referrerIds);

    const dailyTotals = await Promise.all(
      referrerIds.map(referrerId =>
        this.referralCommissionRepository
          .getDailyTotal({ referrerId, date })
          .then(total => ({ referrerId, total }))
      )
    );
    const dailyTotalMap = new Map(
      dailyTotals.map(({ referrerId, total }) => [referrerId, total])
    );

    const commissions: Array<{
      referrerId: IdLike;
      referreeId: IdLike;
      amount: number;
      type: ReferralCommissionType;
      hour: Date;
      date: Date;
    }> = [];

    for (const [referrerIdKey, referreeIds] of referrerMap.entries()) {
      const referrerId = referrerIdMap.get(referrerIdKey);
      if (!referrerId) {
        logger.warn('ReferrerId not found in map', { referrerIdKey });
        continue;
      }
      const tier = tierMap.get(referrerId) || null;
      const tierValues = this.getTierCommissionValues(tier);
      const hourlyPerReferree = tierValues.hourlyPerReferree;

      if (hourlyPerReferree <= 0) {
        continue;
      }

      let dailyTotal = dailyTotalMap.get(referrerId) || 0;
      const dailyLimit = tierValues.dailyLimit;

      logger.info('Processing referrer hourly commissions', {
        referrerId: referrerId.toString(),
        referreeCount: referreeIds.length,
        hourlyPerReferree,
        dailyTotal,
        dailyLimit,
      });

      for (const referreeId of referreeIds) {
        if (dailyLimit > 0 && dailyTotal >= dailyLimit) {
          logger.info('Daily limit reached for referrer', {
            referrerId: referrerId.toString(),
            dailyTotal,
            dailyLimit,
          });
          break;
        }

        const exists =
          await this.referralCommissionRepository.checkHourlyCommissionExists({
            referrerId,
            referreeId,
            hour: date,
            type: ReferralCommissionType.HOURLY_PER_REFERREE,
          });

        if (exists) {
          logger.debug('Commission already exists for referree', {
            referrerId: referrerId.toString(),
            referreeId: referreeId.toString(),
            hour: date.toISOString(),
          });
          continue;
        }

        const remainingLimit =
          dailyLimit > 0 ? dailyLimit - dailyTotal : Infinity;
        const commissionAmount = Math.min(hourlyPerReferree, remainingLimit);

        if (commissionAmount > 0) {
          commissions.push({
            referrerId,
            referreeId,
            amount: commissionAmount,
            type: ReferralCommissionType.HOURLY_PER_REFERREE,
            hour: date,
            date,
          });
          // Update dailyTotal for next iteration to respect daily limit
          dailyTotal += commissionAmount;
        }
      }
    }

    if (commissions.length > 0) {
      await TransactionWrapper.withTransaction(
        async (context: TransactionContext) => {
          const { session } = context;

          for (const commission of commissions) {
            await this.referralCommissionRepository.create(
              {
                ...commission,
                metadata: {
                  description: `Hourly commission for referree`,
                },
              },
              session
            );
          }
        }
      );

      logger.info('Created hourly commissions', {
        count: commissions.length,
        referrerIds: [
          ...new Set(commissions.map(c => c.referrerId.toString())),
        ],
        totalAmount: commissions.reduce((sum, c) => sum + c.amount, 0),
      });
    }
  }

  async processInsuranceCommissions(hour: Date): Promise<void> {
    const date = new Date(hour);
    date.setUTCMinutes(0, 0, 0);

    logger.info('Processing insurance-based referral commissions', {
      hour: date.toISOString(),
    });

    const liveGroups = await this.matchGroupRepository.findByStatus(
      MatchGroupStatus.LIVE
    );

    if (liveGroups.length === 0) {
      logger.info('No live match groups found');
      return;
    }

    const commissions: Array<{
      referrerId: IdLike;
      referreeId: IdLike;
      betId: IdLike;
      matchGroupId: IdLike;
      amount: number;
      type: ReferralCommissionType;
      hour: Date;
      date: Date;
      metadata?: { description?: string };
    }> = [];

    const allBets: Array<{
      bet: BetDoc;
      matchGroup: MatchGroupDoc;
    }> = [];

    for (const matchGroup of liveGroups) {
      const matches = await this.matchRepository.findByGroupId(matchGroup._id);

      if (matches.length === 0) {
        continue;
      }

      const matchIds = matches.map(m => m._id);
      const bets = await this.betRepository.findByMatchGroupId(matchIds);

      for (const bet of bets) {
        if (bet.insurance) {
          allBets.push({ bet, matchGroup });
        }
      }
    }

    if (allBets.length === 0) {
      return;
    }

    const referreeIds = [...new Set(allBets.map(b => b.bet.userId))];
    const referrals = await Promise.all(
      referreeIds.map(referreeId =>
        this.referralRepository
          .findByReferreeId(referreeId)
          .then(ref => ({ referreeId, referral: ref }))
      )
    );

    // Use string keys for consistent lookup
    const referralMap = new Map<string, IdLike>();
    const referreeIdMap = new Map<string, IdLike>();
    for (const { referreeId, referral } of referrals) {
      if (referral) {
        const referreeIdKey = referreeId.toString();
        referralMap.set(referreeIdKey, referral.referrerId);
        referreeIdMap.set(referreeIdKey, referreeId);
      }
    }

    const referrerIds = [...new Set(Array.from(referralMap.values()))];
    const tierMap = await this.getReferrerTiersBatch(referrerIds);

    const dailyTotals = await Promise.all(
      referrerIds.map(referrerId =>
        this.referralCommissionRepository
          .getDailyTotal({ referrerId, date })
          .then(total => ({ referrerId, total }))
      )
    );

    // Normalize keys to strings for consistent lookup
    const dailyTotalMap = new Map<string, number>();
    const referrerIdStringMap = new Map<string, IdLike>();
    for (const { referrerId, total } of dailyTotals) {
      const key = referrerId.toString();
      dailyTotalMap.set(key, total);
      referrerIdStringMap.set(key, referrerId);
    }

    // Track dailyTotal per referrerId during processing
    const dailyTotalTracker = new Map<string, number>();
    for (const referrerId of referrerIds) {
      const key = referrerId.toString();
      dailyTotalTracker.set(key, dailyTotalMap.get(key) || 0);
    }

    for (const { bet, matchGroup } of allBets) {
      const betUserIdKey = bet.userId.toString();
      const referrerId = referralMap.get(betUserIdKey);
      if (!referrerId) {
        continue;
      }

      const referrerIdKey = referrerId.toString();
      const tier = tierMap.get(referrerId) || null;
      const tierValues = this.getTierCommissionValues(tier);

      let dailyTotal = dailyTotalTracker.get(referrerIdKey) || 0;
      const dailyLimit = tierValues.dailyLimit;

      if (dailyLimit > 0 && dailyTotal >= dailyLimit) {
        continue;
      }

      const localConfig = matchGroup.referralCommission;
      const specificInsuranceCommission =
        localConfig?.specificInsurance ?? tierValues.specificInsurance;
      const fullCoverageInsuranceCommission =
        localConfig?.fullCoverageInsurance ?? tierValues.fullCoverageInsurance;
      const bothInsuranceCommission =
        localConfig?.bothInsurance ?? tierValues.bothInsurance;

      if (!bet.insurance) {
        continue;
      }

      const hasSpecific = bet.insurance.specific.enabled;
      const hasFullCoverage = bet.insurance.fullCoverage.enabled;
      const hasBoth = hasSpecific && hasFullCoverage;

      let commissionAmount = 0;
      let commissionType: ReferralCommissionType | null = null;
      let description = '';

      if (hasBoth) {
        commissionAmount = bothInsuranceCommission;
        commissionType = ReferralCommissionType.BOTH_INSURANCE;
        description = 'Commission for bet with both insurances';
      } else if (hasSpecific) {
        commissionAmount = specificInsuranceCommission;
        commissionType = ReferralCommissionType.SPECIFIC_INSURANCE;
        description = 'Commission for bet with specific insurance';
      } else if (hasFullCoverage) {
        commissionAmount = fullCoverageInsuranceCommission;
        commissionType = ReferralCommissionType.FULL_COVERAGE_INSURANCE;
        description = 'Commission for bet with full coverage insurance';
      }

      if (commissionAmount <= 0 || !commissionType) {
        continue;
      }

      const exists =
        await this.referralCommissionRepository.checkBetCommissionExists(
          bet._id,
          date
        );

      if (exists) {
        continue;
      }

      const remainingLimit =
        dailyLimit > 0 ? dailyLimit - dailyTotal : Infinity;
      const finalAmount = Math.min(commissionAmount, remainingLimit);

      if (finalAmount > 0) {
        commissions.push({
          referrerId,
          referreeId: bet.userId,
          betId: bet._id,
          matchGroupId: matchGroup._id,
          amount: finalAmount,
          type: commissionType,
          hour: date,
          date,
          metadata: {
            description,
          },
        });
        // Update dailyTotal for next iteration to respect daily limit
        dailyTotal += finalAmount;
        dailyTotalTracker.set(referrerIdKey, dailyTotal);
      }
    }

    if (commissions.length > 0) {
      await TransactionWrapper.withTransaction(
        async (context: TransactionContext) => {
          const { session } = context;

          for (const commission of commissions) {
            await this.referralCommissionRepository.create(commission, session);
          }
        }
      );

      logger.info('Created insurance-based commissions', {
        count: commissions.length,
      });
    }
  }

  async processDailyCommissions(date: Date): Promise<void> {
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);

    logger.info('Processing daily referral commissions', {
      date: startOfDay.toISOString(),
    });

    const pendingCommissions =
      await this.referralCommissionRepository.getPendingCommissionsByDate(
        startOfDay
      );

    if (pendingCommissions.length === 0) {
      logger.info('No pending commissions to process');
      return;
    }

    // Use string keys for consistent lookup
    const commissionsByReferrer = new Map<string, typeof pendingCommissions>();
    const referrerIdMap = new Map<string, IdLike>();

    for (const commission of pendingCommissions) {
      const referrerId = commission.referrerId;
      const referrerIdKey = referrerId.toString();

      // Store original referrerId for later use
      if (!referrerIdMap.has(referrerIdKey)) {
        referrerIdMap.set(referrerIdKey, referrerId);
      }

      if (!commissionsByReferrer.has(referrerIdKey)) {
        commissionsByReferrer.set(referrerIdKey, []);
      }
      commissionsByReferrer.get(referrerIdKey)!.push(commission);
    }

    await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        for (const [
          referrerIdKey,
          commissions,
        ] of commissionsByReferrer.entries()) {
          const referrerId = referrerIdMap.get(referrerIdKey);
          if (!referrerId) {
            logger.warn('ReferrerId not found in map', { referrerIdKey });
            continue;
          }
          const totalAmount = commissions.reduce((sum, c) => sum + c.amount, 0);

          if (totalAmount <= 0) {
            continue;
          }

          const user = await User.findById(referrerId)
            .select('+wallet')
            .session(session || null);

          if (!user) {
            logger.warn('Referrer not found', {
              referrerId: referrerId.toString(),
            });
            continue;
          }

          await User.updateOne(
            { _id: referrerId },
            {
              $inc: { 'wallet.balance': totalAmount },
              $set: { 'wallet.updatedAt': new Date() },
            },
            { session }
          );

          const transaction = new Transaction({
            receiver: referrerId,
            amount: totalAmount,
            type: TransactionType.COMMISSION,
            metadata: {
              description: `Daily referral commission for ${commissions.length} commission(s)`,
            },
          });
          await transaction.save({ session });

          const commissionIds = commissions.map(c => c._id);
          await this.referralCommissionRepository.markAsProcessed(
            commissionIds,
            session
          );

          await notificationService.createNotification({
            userIds: [referrerId],
            title: 'Referral Commission Received',
            message: `You have received **${totalAmount}** in referral commissions for ${commissions.length} commission(s).`,
            type: NotificationType.SUCCESS,
            createdBy: referrerId,
          });

          logger.info('Processed daily commissions for referrer', {
            referrerId: referrerId.toString(),
            totalAmount,
            count: commissions.length,
          });
        }
      }
    );

    logger.info('Completed processing daily commissions', {
      totalCommissions: pendingCommissions.length,
    });
  }
}

const referralCommissionService = new ReferralCommissionService();
export default referralCommissionService;
