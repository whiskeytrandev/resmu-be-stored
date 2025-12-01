import mongoose from 'mongoose';

import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares/error-handler';
import { BetDoc, BetStatus } from '../models/bet';
import { MatchDoc, MatchOutcomeType } from '../models/match';
import { MatchGroupStatus } from '../models/match-group';
import { NotificationType } from '../models/notification';
import { Outcome, OutcomeDoc } from '../models/outcome';
import { TransactionType } from '../models/transaction';
import { Transaction } from '../models/transaction';
import { User } from '../models/user';
import BetRepository, { ListBetsParams } from '../repositories/bet';
import MatchRepository from '../repositories/match';
import MatchGroupRepository from '../repositories/match-group';
import OutcomeRepository from '../repositories/outcome';
import { IdLike } from '../types/like';
import {
  TransactionContext,
  TransactionWrapper,
} from '../utils/transaction-wrapper';
import configurationService from './configuration';
import notificationService from './notification';

export interface CreateBetParams {
  userId: string;
  matchGroupId: string;
  amount: number;
  predictions?: Array<{
    matchId: string;
    result: Array<{
      outcomeId: string;
      score: number;
    }>;
  }>;
  insurance?: {
    specific?: {
      enabled: boolean;
      protectedMatchId?: string;
    };
    fullCoverage?: {
      enabled: boolean;
    };
  };
}

class BetService {
  private betRepository: BetRepository;
  private matchRepository: MatchRepository;
  private matchGroupRepository: MatchGroupRepository;
  private outcomeRepository: OutcomeRepository;

  constructor() {
    this.betRepository = new BetRepository();
    this.matchRepository = new MatchRepository();
    this.matchGroupRepository = new MatchGroupRepository();
    this.outcomeRepository = new OutcomeRepository();
  }

  async createBet(params: CreateBetParams): Promise<BetDoc> {
    const {
      userId,
      matchGroupId,
      amount,
      predictions = [],
      insurance,
    } = params;

    if (amount <= 0) {
      throw new AppError(
        'Bet amount must be greater than 0',
        StatusCode.BAD_REQUEST
      );
    }

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        const matchGroup =
          await this.matchGroupRepository.findById(matchGroupId);

        if (!matchGroup) {
          throw new AppError('Match Group not found', StatusCode.NOT_FOUND);
        }

        if (
          matchGroup.status !== MatchGroupStatus.SCHEDULED &&
          matchGroup.status !== MatchGroupStatus.LIVE
        ) {
          throw new AppError(
            'This match group is not currently available for betting',
            StatusCode.BAD_REQUEST
          );
        }

        const matches = await this.matchRepository.findByGroupId(
          matchGroup._id,
          session
        );

        if (matches.length === 0) {
          throw new AppError(
            'This match group does not contain any matches',
            StatusCode.BAD_REQUEST
          );
        }

        const existingBet =
          await this.betRepository.findByUserIdAndMatchGroupId(
            userId,
            matchGroup._id,
            session
          );

        if (existingBet) {
          throw new AppError(
            'You have already placed a bet on this match group',
            StatusCode.BAD_REQUEST
          );
        }

        const user = await User.findById(userId)
          .select('+wallet')
          .session(session || null);

        if (!user) {
          throw new AppError('User not found', StatusCode.NOT_FOUND);
        }

        let specificInsuranceCost = 0;
        let fullCoverageInsuranceCost = 0;
        const insuranceData: {
          specific: {
            enabled: boolean;
            protectedMatchId?: IdLike;
            used: boolean;
            cost: number;
          };
          fullCoverage: {
            enabled: boolean;
            used: boolean;
            cost: number;
          };
        } = {
          specific: {
            enabled: false,
            used: false,
            cost: 0,
          },
          fullCoverage: {
            enabled: false,
            used: false,
            cost: 0,
          },
        };

        const configuration = await configurationService.getConfiguration();

        if (insurance?.specific && insurance.specific.enabled) {
          if (!insurance.specific.protectedMatchId) {
            throw new AppError(
              'Please select a match to protect with specific insurance',
              StatusCode.BAD_REQUEST
            );
          }

          const specificInsurance = insurance.specific;
          const protectedMatch = matches.find(
            m => m._id.toString() === specificInsurance.protectedMatchId
          );

          if (!protectedMatch) {
            throw new AppError(
              'The selected match is not part of this match group',
              StatusCode.BAD_REQUEST
            );
          }

          specificInsuranceCost = amount * configuration.insurance.specificRate;
          insuranceData.specific = {
            enabled: true,
            protectedMatchId: new mongoose.Types.ObjectId(
              specificInsurance.protectedMatchId
            ),
            used: false,
            cost: specificInsuranceCost,
          };
        }

        if (insurance?.fullCoverage?.enabled) {
          fullCoverageInsuranceCost =
            amount * configuration.insurance.fullCoverageRate;
          insuranceData.fullCoverage = {
            enabled: true,
            used: false,
            cost: fullCoverageInsuranceCost,
          };
        }

        const totalCost =
          amount + specificInsuranceCost + fullCoverageInsuranceCost;

        if (user.wallet.balance < totalCost) {
          throw new AppError('Insufficient balance', StatusCode.BAD_REQUEST);
        }

        const predictionMap = new Map<string, (typeof predictions)[0]>();
        predictions.forEach(pred => {
          predictionMap.set(pred.matchId, pred);
        });

        const betDetails = matches.map((match: MatchDoc) => {
          const prediction = predictionMap.get(match._id.toString());

          if (prediction) {
            return {
              matchId: match._id,
              result: prediction.result.map(r => ({
                outcomeId: new mongoose.Types.ObjectId(r.outcomeId),
                score: r.score,
              })),
            };
          }

          const homeOutcome = match.outcomes.find(
            o => o.as === MatchOutcomeType.HOME
          );
          const awayOutcome = match.outcomes.find(
            o => o.as === MatchOutcomeType.AWAY
          );

          if (!homeOutcome || !awayOutcome) {
            throw new AppError(
              'This match is missing team information. Please try again later.',
              StatusCode.BAD_REQUEST
            );
          }

          return {
            matchId: match._id,
            result: [
              {
                outcomeId: homeOutcome._id,
                score: 0,
              },
              {
                outcomeId: awayOutcome._id,
                score: 0,
              },
            ],
          };
        });

        await User.updateOne(
          { _id: userId },
          {
            $inc: { 'wallet.balance': -totalCost },
            $set: {
              'wallet.updatedAt': new Date(),
              'flags.hasRecentBet': true,
            },
          },
          { session }
        );

        const transaction = new Transaction({
          receiver: new mongoose.Types.ObjectId(userId),
          amount: -totalCost,
          type: TransactionType.DEBIT,
          metadata: {
            description: `Bet placed on Match Group: ${matchGroupId}${specificInsuranceCost > 0 ? ` (with Specific Insurance: ${specificInsuranceCost})` : ''}${fullCoverageInsuranceCost > 0 ? ` (with Full Coverage Insurance: ${fullCoverageInsuranceCost})` : ''}`,
          },
        });
        await transaction.save({ session });

        const bet = await this.betRepository.createBet(
          {
            userId: new mongoose.Types.ObjectId(userId),
            matchGroupId: matchGroup._id,
            details: betDetails,
            amount,
            reward: 0,
            status: BetStatus.PENDING,
            insurance: insuranceData,
          },
          session
        );

        const insuranceInfo = [];
        if (specificInsuranceCost > 0) {
          insuranceInfo.push(`Specific Insurance: ${specificInsuranceCost}`);
        }
        if (fullCoverageInsuranceCost > 0) {
          insuranceInfo.push(
            `Full Coverage Insurance: ${fullCoverageInsuranceCost}`
          );
        }
        const insuranceMessage =
          insuranceInfo.length > 0
            ? `\n\nInsurance: ${insuranceInfo.join(', ')}`
            : '';

        await notificationService.createNotification({
          userIds: [userId],
          title: 'Bet Placed Successfully',
          message: `Your bet of **${amount}** has been placed on Match Group: **${matchGroup.metadata.title || matchGroupId}**.\n\nTotal cost: **${totalCost}**${insuranceMessage}`,
          type: NotificationType.INFO,
          createdBy: new mongoose.Types.ObjectId(userId),
        });

        return bet;
      }
    );
  }

  async listBets(params: ListBetsParams): Promise<{
    items: BetDoc[];
    pagination: {
      currentPage: number;
      totalPages: number;
      totalItems: number;
      hasNext: boolean;
      hasPrev: boolean;
    };
    outcomes: Map<string, Pick<OutcomeDoc, '_id' | 'name' | 'logo'>>;
  }> {
    const result = await this.betRepository.listBetsByUserId(params);

    if (result.items.length === 0) {
      return {
        items: result.items,
        pagination: result.pagination,
        outcomes: new Map(),
      };
    }

    const outcomeIds = new Set<string>();
    for (const bet of result.items) {
      for (const detail of bet.details) {
        for (const resultItem of detail.result) {
          outcomeIds.add(resultItem.outcomeId.toString());
        }
      }
    }

    if (outcomeIds.size === 0) {
      return {
        items: result.items,
        pagination: result.pagination,
        outcomes: new Map(),
      };
    }

    const outcomeObjectIds = Array.from(outcomeIds).map(
      id => new mongoose.Types.ObjectId(id)
    );

    const outcomesArray = (await Outcome.find({
      _id: { $in: outcomeObjectIds },
    })
      .select('_id name logo')
      .lean()) as Array<Pick<OutcomeDoc, '_id' | 'name' | 'logo'>>;

    const outcomesMap = new Map<
      string,
      Pick<OutcomeDoc, '_id' | 'name' | 'logo'>
    >();
    for (const outcome of outcomesArray) {
      outcomesMap.set(outcome._id.toString(), outcome);
    }

    return {
      items: result.items,
      pagination: result.pagination,
      outcomes: outcomesMap,
    };
  }
}

const betService = new BetService();
export default betService;
