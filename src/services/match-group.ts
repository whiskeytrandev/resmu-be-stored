import mongoose from 'mongoose';

import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares/error-handler';
import { BetInsurance, BetStatus } from '../models/bet';
import {
  Match,
  MatchDoc,
  MatchOutcomeType,
  MatchStatus,
} from '../models/match';
import { MatchGroupDoc, MatchGroupStatus } from '../models/match-group';
import { NotificationType } from '../models/notification';
import { TransactionType } from '../models/transaction';
import { Transaction } from '../models/transaction';
import { User } from '../models/user';
import BetRepository from '../repositories/bet';
import MatchRepository from '../repositories/match';
import MatchGroupRepository, {
  GetMatchGroupStatisticsParams,
  ListMatchGroupsParams,
  MatchGroupStatistic,
} from '../repositories/match-group';
import { PaginatedResponse } from '../types';
import { IdLike } from '../types/like';
import {
  TransactionContext,
  TransactionWrapper,
} from '../utils/transaction-wrapper';
import notificationService from './notification';

export interface CreateMatchGroupParams {
  startTime: Date;
  matches: Array<{
    startTime: Date;
    outcomes: Array<{
      outcomeId: string;
      as: MatchOutcomeType;
      score: number;
    }>;
  }>;
  createdBy?: IdLike;
}

export interface UpdateMatchGroupParams {
  matchGroupId: string;
  startTime?: Date;
  status?: MatchGroupStatus;
  matches?: Array<{
    id: string;
    startTime?: Date;
    outcomes?: Array<{
      outcomeId: string;
      as: MatchOutcomeType;
      score: number;
    }>;
  }>;
  updatedBy?: IdLike;
}

class MatchGroupService {
  private matchRepository: MatchRepository;
  private matchGroupRepository: MatchGroupRepository;
  private betRepository: BetRepository;

  constructor() {
    this.matchRepository = new MatchRepository();
    this.matchGroupRepository = new MatchGroupRepository();
    this.betRepository = new BetRepository();
  }

  private async generateTitle(
    matchGroupId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<string> {
    const matches = await this.matchRepository.findMatchesWithOutcomes(
      matchGroupId,
      session
    );

    const titleParts: string[] = [];

    for (const match of matches) {
      const homeOutcome = match.matchOutcomes.find(
        (o: { as: string; name: string; logo: string }) =>
          o.as === MatchOutcomeType.HOME
      );
      const awayOutcome = match.matchOutcomes.find(
        (o: { as: string; name: string; logo: string }) =>
          o.as === MatchOutcomeType.AWAY
      );

      if (homeOutcome && awayOutcome) {
        titleParts.push(`${homeOutcome.name} vs ${awayOutcome.name}`);
      }
    }

    return titleParts.join(', ');
  }

  private async getMatchTitle(matchId: IdLike): Promise<string | null> {
    const matchObjectId =
      typeof matchId === 'string'
        ? new mongoose.Types.ObjectId(matchId)
        : matchId;

    const result = await Match.aggregate([
      {
        $match: { _id: matchObjectId },
      },
      {
        $unwind: '$outcomes',
      },
      {
        $lookup: {
          from: 'outcomes',
          localField: 'outcomes._id',
          foreignField: '_id',
          as: 'outcomeDetails',
        },
      },
      {
        $unwind: '$outcomeDetails',
      },
      {
        $group: {
          _id: '$_id',
          matchOutcomes: {
            $push: {
              as: '$outcomes.as',
              name: '$outcomeDetails.name',
              logo: '$outcomeDetails.logo',
            },
          },
        },
      },
    ]);

    if (!result || result.length === 0) {
      return null;
    }

    const matchData = result[0];
    const homeOutcome = matchData.matchOutcomes.find(
      (o: { as: string; name: string; logo: string }) =>
        o.as === MatchOutcomeType.HOME
    );
    const awayOutcome = matchData.matchOutcomes.find(
      (o: { as: string; name: string; logo: string }) =>
        o.as === MatchOutcomeType.AWAY
    );

    if (homeOutcome && awayOutcome) {
      return `${homeOutcome.name} vs ${awayOutcome.name}`;
    }

    return null;
  }

  async createMatchGroup(
    params: CreateMatchGroupParams
  ): Promise<MatchGroupDoc> {
    const { startTime, matches } = params;

    // Validate start time is in the future
    if (startTime <= new Date()) {
      throw new AppError(
        'Start time must be in the future',
        StatusCode.BAD_REQUEST
      );
    }

    // Validate at least one match
    if (!matches || matches.length === 0) {
      throw new AppError(
        'At least one match is required',
        StatusCode.BAD_REQUEST
      );
    }

    // Validate each match has both HOME and AWAY outcomes
    for (const match of matches) {
      const hasHome = match.outcomes.some(o => o.as === MatchOutcomeType.HOME);
      const hasAway = match.outcomes.some(o => o.as === MatchOutcomeType.AWAY);

      if (!hasHome || !hasAway) {
        throw new AppError(
          'Each match must include both teams',
          StatusCode.BAD_REQUEST
        );
      }
    }

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        const matchGroup = await this.matchGroupRepository.createMatchGroup(
          {
            startTime,
            status: MatchGroupStatus.SCHEDULED,
            metadata: {
              title: '',
            },
          },
          session
        );

        for (const matchData of matches) {
          await this.matchRepository.createMatch(
            {
              groupId: matchGroup._id,
              startTime: matchData.startTime,
              status: MatchStatus.SCHEDULED,
              outcomes: matchData.outcomes.map(o => ({
                _id: new mongoose.Types.ObjectId(o.outcomeId),
                as: o.as,
                score: o.score,
              })),
            },
            session
          );
        }

        const title = await this.generateTitle(matchGroup._id, session);

        const updatedMatchGroup =
          await this.matchGroupRepository.updateMatchGroup(
            matchGroup._id.toString(),
            { metadata: { title } },
            session
          );

        if (!updatedMatchGroup) {
          throw new AppError(
            'Unable to create match group. Please try again later.',
            StatusCode.INTERNAL_SERVER_ERROR
          );
        }

        await User.updateMany(
          { 'flags.isDeleted': false },
          { $set: { 'flags.hasRecentBet': false } },
          { session }
        );

        if (params.createdBy) {
          await notificationService.notifyNewMatchGroup(
            updatedMatchGroup._id,
            title,
            params.createdBy,
            session
          );
        }

        return updatedMatchGroup;
      }
    );
  }

  async listMatchGroups(
    params: ListMatchGroupsParams,
    userId?: IdLike
  ): Promise<
    PaginatedResponse<
      MatchGroupDoc & {
        matches?: Array<{
          _id: mongoose.Types.ObjectId;
          groupId: mongoose.Types.ObjectId;
          startTime: Date;
          completedAt?: Date;
          status: string;
          outcomes: Array<{
            outcomeId: mongoose.Types.ObjectId;
            as: string;
            score: number;
            name: string;
            logo: string;
          }>;
          createdAt: Date;
          updatedAt: Date;
        }>;
        participants?: unknown;
        totalParticipantsCount?: number;
        isPredicted?: boolean;
      }
    >
  > {
    const result = await this.matchGroupRepository.listMatchGroups(params);

    const shouldIncludeParticipants =
      params.includeParticipants && params.participantsLimit;

    const enrichedPromises = result.items.map(async matchGroup => {
      const matchGroupWithData = matchGroup as MatchGroupDoc & {
        matches?: Array<{
          _id: mongoose.Types.ObjectId;
          groupId: mongoose.Types.ObjectId;
          startTime: Date;
          completedAt?: Date;
          status: string;
          outcomes: Array<{
            outcomeId: mongoose.Types.ObjectId;
            as: string;
            score: number;
            name: string;
            logo: string;
          }>;
          createdAt: Date;
          updatedAt: Date;
        }>;
        participants?: Array<{
          userId: mongoose.Types.ObjectId;
          totalBetAmount: number;
          user: {
            _id: mongoose.Types.ObjectId;
            personalInfo: {
              firstName: string;
              lastName?: string;
              dateOfBirth: Date;
              avatar: string;
              updatedAt: Date;
            };
          };
        }>;
        totalParticipantsCount?: number;
        isPredicted?: boolean;
      };

      if (shouldIncludeParticipants) {
        const participantsData =
          await this.betRepository.findParticipantsByMatchGroupId(
            matchGroup._id.toString(),
            params.participantsLimit!
          );

        matchGroupWithData.participants = participantsData.participants;
        matchGroupWithData.totalParticipantsCount = participantsData.totalCount;
      }

      if (userId) {
        const existingBet =
          await this.betRepository.findByUserIdAndMatchGroupId(
            userId,
            matchGroup._id
          );
        matchGroupWithData.isPredicted = !!existingBet;
      } else {
        matchGroupWithData.isPredicted = false;
      }

      return matchGroupWithData;
    });

    const enrichedResults = await Promise.all(enrichedPromises);

    return {
      items: enrichedResults,
      pagination: result.pagination,
    };
  }

  async getMatchGroupDetail(
    matchGroupId: string,
    options?: {
      includeParticipants?: boolean;
      participantsLimit?: number;
      includeMatches?: boolean;
    },
    userId?: IdLike
  ): Promise<
    MatchGroupDoc & {
      matches?: Array<{
        _id: mongoose.Types.ObjectId;
        groupId: mongoose.Types.ObjectId;
        startTime: Date;
        completedAt?: Date;
        status: string;
        outcomes: Array<{
          outcomeId: mongoose.Types.ObjectId;
          as: string;
          score: number;
          name: string;
          logo: string;
        }>;
        createdAt: Date;
        updatedAt: Date;
      }>;
      participants?: Array<{
        userId: mongoose.Types.ObjectId;
        totalBetAmount: number;
        user: {
          _id: mongoose.Types.ObjectId;
          personalInfo: {
            firstName: string;
            lastName?: string;
            dateOfBirth: Date;
            avatar: string;
            updatedAt: Date;
          };
        };
      }>;
      totalParticipantsCount?: number;
      isPredicted?: boolean;
    }
  > {
    const matchGroup = await this.matchGroupRepository.findById(matchGroupId);

    if (!matchGroup) {
      throw new AppError('Match Group not found', StatusCode.NOT_FOUND);
    }

    const result = matchGroup as MatchGroupDoc & {
      matches?: Array<{
        _id: mongoose.Types.ObjectId;
        groupId: mongoose.Types.ObjectId;
        startTime: Date;
        completedAt?: Date;
        status: string;
        outcomes: Array<{
          outcomeId: mongoose.Types.ObjectId;
          as: string;
          score: number;
          name: string;
          logo: string;
        }>;
        createdAt: Date;
        updatedAt: Date;
      }>;
      participants?: Array<{
        userId: mongoose.Types.ObjectId;
        totalBetAmount: number;
        user: {
          _id: mongoose.Types.ObjectId;
          personalInfo: {
            firstName: string;
            lastName?: string;
            dateOfBirth: Date;
            avatar: string;
            updatedAt: Date;
          };
        };
      }>;
      totalParticipantsCount?: number;
      isPredicted?: boolean;
    };

    if (options?.includeMatches) {
      result.matches = await this.matchRepository.findMatchesWithOutcomeDetails(
        matchGroup._id
      );
    }

    if (options?.includeParticipants && options?.participantsLimit) {
      const participantsData =
        await this.betRepository.findParticipantsByMatchGroupId(
          matchGroupId,
          options.participantsLimit
        );
      result.participants = participantsData.participants;
      result.totalParticipantsCount = participantsData.totalCount;
    }

    if (userId) {
      const existingBet = await this.betRepository.findByUserIdAndMatchGroupId(
        userId,
        matchGroup._id
      );
      result.isPredicted = !!existingBet;
    } else {
      result.isPredicted = false;
    }

    return result;
  }

  async updateMatchGroup(
    params: UpdateMatchGroupParams
  ): Promise<MatchGroupDoc> {
    const { matchGroupId, startTime, status, matches, updatedBy } = params;

    const matchGroup = await this.matchGroupRepository.findById(matchGroupId);

    if (!matchGroup) {
      throw new AppError('Match Group not found', StatusCode.NOT_FOUND);
    }

    const oldStatus = matchGroup.status;
    let shouldRegenerateTitle = false;

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        const updateData: Partial<MatchGroupDoc> = {};

        if (startTime !== undefined) {
          if (startTime <= new Date()) {
            throw new AppError(
              'Start time must be in the future',
              StatusCode.BAD_REQUEST
            );
          }
          updateData.startTime = startTime;
        }

        if (status !== undefined) {
          updateData.status = status;
        }

        if (matches && matches.length > 0) {
          for (const matchData of matches) {
            const match = await this.matchRepository.findById(matchData.id);

            if (!match || match.groupId.toString() !== matchGroupId) {
              continue;
            }

            if (
              match.status !== MatchStatus.SCHEDULED &&
              match.status !== MatchStatus.LIVE
            ) {
              continue;
            }

            const matchUpdateData: Partial<MatchDoc> = {};

            if (matchData.startTime !== undefined) {
              matchUpdateData.startTime = matchData.startTime;
            }

            if (matchData.outcomes !== undefined) {
              const hasHome = matchData.outcomes.some(
                o => o.as === MatchOutcomeType.HOME
              );
              const hasAway = matchData.outcomes.some(
                o => o.as === MatchOutcomeType.AWAY
              );

              if (!hasHome || !hasAway) {
                continue;
              }

              matchUpdateData.outcomes = matchData.outcomes.map(o => ({
                _id: new mongoose.Types.ObjectId(o.outcomeId),
                as: o.as,
                score: o.score,
              }));

              shouldRegenerateTitle = true;
            }

            if (Object.keys(matchUpdateData).length > 0) {
              await this.matchRepository.updateMatch(
                matchData.id,
                matchUpdateData,
                session
              );
            }
          }
        }

        if (shouldRegenerateTitle) {
          const title = await this.generateTitle(matchGroup._id, session);
          updateData.metadata = { ...matchGroup.metadata, title };
        }

        if (Object.keys(updateData).length > 0) {
          await this.matchGroupRepository.updateMatchGroup(
            matchGroupId,
            updateData,
            session
          );
        }

        const updatedMatchGroup =
          await this.matchGroupRepository.findById(matchGroupId);

        if (!updatedMatchGroup) {
          throw new AppError(
            'Unable to update match group. Please try again later.',
            StatusCode.INTERNAL_SERVER_ERROR
          );
        }

        if (
          updatedBy &&
          status !== undefined &&
          oldStatus !== status &&
          updatedMatchGroup.metadata.title
        ) {
          await notificationService.notifyMatchGroupStatusChange(
            updatedMatchGroup._id,
            updatedMatchGroup.metadata.title,
            oldStatus,
            status,
            updatedBy,
            session
          );
        }

        return updatedMatchGroup;
      }
    );
  }

  async deleteMatchGroup(matchGroupId: string): Promise<void> {
    const matchGroup = await this.matchGroupRepository.findById(matchGroupId);

    if (!matchGroup) {
      throw new AppError('Match Group not found', StatusCode.NOT_FOUND);
    }

    if (
      matchGroup.status !== MatchGroupStatus.SCHEDULED &&
      matchGroup.status !== MatchGroupStatus.LIVE
    ) {
      throw new AppError(
        'Match group can only be deleted when it is scheduled or live',
        StatusCode.BAD_REQUEST
      );
    }

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        await this.matchGroupRepository.updateMatchGroup(
          matchGroupId,
          { status: MatchGroupStatus.CANCELLED },
          session
        );

        await this.matchRepository.updateMatchesByGroupId(
          matchGroup._id,
          { status: { $ne: MatchStatus.FINISHED } },
          { status: MatchStatus.CANCELLED },
          session
        );

        await this.processRewards(matchGroup._id, session);
      }
    );
  }

  private async processRewards(
    matchGroupId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<void> {
    const matchGroup = await this.matchGroupRepository.findById(
      matchGroupId.toString()
    );
    const matchGroupTitle =
      matchGroup?.metadata.title || matchGroupId.toString();

    const matches = await this.matchRepository.findByGroupId(
      matchGroupId,
      session
    );

    if (matches.length === 0) {
      return;
    }

    const matchIds = matches.map(m => m._id);
    const bets = await this.betRepository.findByMatchGroupId(matchIds, session);

    if (bets.length === 0) {
      return;
    }

    const finishedMatches = matches.filter(
      m => m.status === MatchStatus.FINISHED
    );

    if (finishedMatches.length === 0) {
      return;
    }

    for (const bet of bets) {
      if (bet.status !== BetStatus.PENDING) {
        continue;
      }

      const insurance = bet.insurance;
      const predictionResults = new Map<
        string,
        { matchId: string; isCorrect: boolean; isCoveredByInsurance: boolean }
      >();

      for (const match of finishedMatches) {
        const matchIdStr = match._id.toString();
        const betDetail = bet.details.find(
          d => d.matchId.toString() === matchIdStr
        );

        if (!betDetail) {
          predictionResults.set(matchIdStr, {
            matchId: matchIdStr,
            isCorrect: false,
            isCoveredByInsurance: false,
          });
          continue;
        }

        const betResultMap = new Map<string, number>();
        betDetail.result.forEach(r => {
          betResultMap.set(r.outcomeId.toString(), r.score);
        });

        const matchOutcomeMap = new Map<string, number>();
        match.outcomes.forEach(o => {
          matchOutcomeMap.set(o._id.toString(), o.score);
        });

        let matchPredictionCorrect = true;
        for (const [outcomeId, predictedScore] of betResultMap.entries()) {
          const actualScore = matchOutcomeMap.get(outcomeId);
          if (actualScore === undefined || actualScore !== predictedScore) {
            matchPredictionCorrect = false;
            break;
          }
        }

        let isCoveredByInsurance = false;

        if (!matchPredictionCorrect) {
          const protectedMatchIdStr =
            insurance?.specific?.protectedMatchId?.toString();

          if (
            insurance?.specific?.enabled &&
            !insurance.specific.used &&
            protectedMatchIdStr === matchIdStr
          ) {
            isCoveredByInsurance = true;
          }
        }

        predictionResults.set(matchIdStr, {
          matchId: matchIdStr,
          isCorrect: matchPredictionCorrect,
          isCoveredByInsurance,
        });
      }

      let allPredictionsMatch = true;
      let hasWrongPrediction = false;
      let specificInsuranceUsed = false;
      let fullCoverageInsuranceUsed = false;

      for (const [, result] of predictionResults.entries()) {
        if (!result.isCorrect) {
          hasWrongPrediction = true;

          if (result.isCoveredByInsurance) {
            specificInsuranceUsed = true;
          } else {
            allPredictionsMatch = false;
          }
        }
      }

      if (hasWrongPrediction && !allPredictionsMatch) {
        if (
          !specificInsuranceUsed &&
          insurance?.fullCoverage?.enabled &&
          !insurance.fullCoverage.used
        ) {
          fullCoverageInsuranceUsed = true;
          allPredictionsMatch = true;
        }
      }

      if (allPredictionsMatch) {
        const rewardAmount = bet.amount * 2;
        const updatedInsurance: BetInsurance = {
          specific: {
            ...bet.insurance!.specific,
            used: specificInsuranceUsed || bet.insurance!.specific.used,
          },
          fullCoverage: {
            ...bet.insurance!.fullCoverage,
            used: fullCoverageInsuranceUsed || bet.insurance!.fullCoverage.used,
          },
        };

        await this.betRepository.updateBet(
          bet._id,
          {
            status: BetStatus.WON,
            reward: rewardAmount,
            insurance: updatedInsurance,
          },
          session
        );

        await User.updateOne(
          { _id: bet.userId },
          {
            $inc: { 'wallet.balance': rewardAmount },
            $set: { 'wallet.updatedAt': new Date() },
          },
          { session }
        );

        const transaction = new Transaction({
          receiver: bet.userId,
          amount: rewardAmount,
          type: TransactionType.REWARD,
          metadata: {
            description: `Reward for winning bet on Match Group: ${matchGroupId}${specificInsuranceUsed ? ' (with Specific Insurance)' : ''}${fullCoverageInsuranceUsed ? ' (with Full Coverage Insurance)' : ''}`,
          },
        });
        await transaction.save({ session });

        const insuranceNote = specificInsuranceUsed
          ? ' (Specific Insurance was used)'
          : fullCoverageInsuranceUsed
            ? ' (Full Coverage Insurance was used)'
            : '';

        await notificationService.createNotification({
          userIds: [bet.userId],
          title: 'Bet Won! 🎉',
          message: `Congratulations! Your bet of **${bet.amount}** on **${matchGroupTitle}** has won!\n\nReward: **${rewardAmount}**${insuranceNote}`,
          type: NotificationType.SUCCESS,
          createdBy: bet.userId,
        });
      } else {
        await this.betRepository.updateBet(
          bet._id,
          {
            status: BetStatus.LOST,
          },
          session
        );

        await notificationService.createNotification({
          userIds: [bet.userId],
          title: 'Bet Result',
          message: `Your bet of **${bet.amount}** on **${matchGroupTitle}** did not win. Better luck next time!`,
          type: NotificationType.INFO,
          createdBy: bet.userId,
        });
      }
    }
  }

  private async checkAndUpdateMatchGroupStatus(
    matchGroupId: IdLike,
    session?: mongoose.ClientSession
  ): Promise<void> {
    const matches = await this.matchRepository.findByGroupId(
      matchGroupId,
      session
    );

    if (matches.length === 0) {
      return;
    }

    const statusCounts = {
      [MatchStatus.SCHEDULED]: 0,
      [MatchStatus.LIVE]: 0,
      [MatchStatus.FINISHED]: 0,
      [MatchStatus.CANCELLED]: 0,
      [MatchStatus.POSTPONED]: 0,
    };

    matches.forEach(match => {
      statusCounts[match.status as MatchStatus]++;
    });

    const totalMatches = matches.length;
    const hasScheduledOrLive =
      statusCounts[MatchStatus.SCHEDULED] > 0 ||
      statusCounts[MatchStatus.LIVE] > 0;

    let matchGroupStatus: MatchGroupStatus | null = null;
    let shouldUpdateCompletedAt = false;

    if (statusCounts[MatchStatus.FINISHED] === totalMatches) {
      matchGroupStatus = MatchGroupStatus.FINISHED;
      shouldUpdateCompletedAt = true;
    } else if (statusCounts[MatchStatus.CANCELLED] === totalMatches) {
      matchGroupStatus = MatchGroupStatus.CANCELLED;
    } else if (statusCounts[MatchStatus.POSTPONED] === totalMatches) {
      matchGroupStatus = MatchGroupStatus.POSTPONED;
    } else if (
      !hasScheduledOrLive &&
      statusCounts[MatchStatus.FINISHED] +
        statusCounts[MatchStatus.CANCELLED] +
        statusCounts[MatchStatus.POSTPONED] ===
        totalMatches
    ) {
      matchGroupStatus = MatchGroupStatus.FINISHED;
      shouldUpdateCompletedAt = true;
    }

    if (matchGroupStatus !== null) {
      await this.matchGroupRepository.updateMatchGroupStatus(
        matchGroupId.toString(),
        matchGroupStatus,
        shouldUpdateCompletedAt ? new Date() : undefined,
        session
      );

      if (
        matchGroupStatus === MatchGroupStatus.FINISHED ||
        matchGroupStatus === MatchGroupStatus.CANCELLED ||
        matchGroupStatus === MatchGroupStatus.POSTPONED
      ) {
        await this.processRewards(matchGroupId, session);
      }
    }
  }

  async updateMatchStatus(
    matchId: string,
    status: MatchStatus,
    updatedBy?: IdLike
  ): Promise<MatchDoc> {
    const match = await this.matchRepository.findById(matchId);

    if (!match) {
      throw new AppError('Match not found', StatusCode.NOT_FOUND);
    }

    if (
      match.status !== MatchStatus.SCHEDULED &&
      match.status !== MatchStatus.LIVE
    ) {
      throw new AppError(
        'Match can only be updated when it is scheduled or live',
        StatusCode.BAD_REQUEST
      );
    }

    const oldStatus = match.status;

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        const updateData: Partial<MatchDoc> = {
          status,
        };

        if (status === MatchStatus.FINISHED) {
          updateData.completedAt = new Date();
        }

        const updatedMatch = await this.matchRepository.updateMatch(
          matchId,
          updateData,
          session
        );

        if (!updatedMatch) {
          throw new AppError(
            'Unable to update match. Please try again later.',
            StatusCode.INTERNAL_SERVER_ERROR
          );
        }

        await this.checkAndUpdateMatchGroupStatus(match.groupId, session);

        if (updatedBy && oldStatus !== status) {
          const matchTitle = await this.getMatchTitle(match._id);
          if (matchTitle) {
            await notificationService.notifyMatchStatusChange(
              match._id,
              matchTitle,
              oldStatus,
              status,
              updatedBy,
              session
            );
          }
        }

        return updatedMatch;
      }
    );
  }

  async updateMatchScore(
    matchId: string,
    outcomes: Array<{
      outcomeId: string;
      as: MatchOutcomeType;
      score: number;
    }>,
    updatedBy?: IdLike
  ): Promise<MatchDoc> {
    const match = await this.matchRepository.findById(matchId);

    if (!match) {
      throw new AppError('Match not found', StatusCode.NOT_FOUND);
    }

    if (
      match.status !== MatchStatus.SCHEDULED &&
      match.status !== MatchStatus.LIVE
    ) {
      throw new AppError(
        'Match can only be updated when it is scheduled or live',
        StatusCode.BAD_REQUEST
      );
    }

    const hasHome = outcomes.some(o => o.as === MatchOutcomeType.HOME);
    const hasAway = outcomes.some(o => o.as === MatchOutcomeType.AWAY);

    if (!hasHome || !hasAway) {
      throw new AppError(
        'Each match must include both teams',
        StatusCode.BAD_REQUEST
      );
    }

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        const updateData: Partial<MatchDoc> = {
          outcomes: outcomes.map(o => ({
            _id: new mongoose.Types.ObjectId(o.outcomeId),
            as: o.as,
            score: o.score,
          })),
          status: MatchStatus.FINISHED,
          completedAt: new Date(),
        };

        const updatedMatch = await this.matchRepository.updateMatch(
          matchId,
          updateData,
          session
        );

        if (!updatedMatch) {
          throw new AppError(
            'Unable to update match. Please try again later.',
            StatusCode.INTERNAL_SERVER_ERROR
          );
        }

        await this.checkAndUpdateMatchGroupStatus(match.groupId, session);

        if (updatedBy) {
          const matchTitle = await this.getMatchTitle(match._id);
          if (matchTitle) {
            const homeOutcome = outcomes.find(
              o => o.as === MatchOutcomeType.HOME
            );
            const awayOutcome = outcomes.find(
              o => o.as === MatchOutcomeType.AWAY
            );

            if (homeOutcome && awayOutcome) {
              const scores = `${homeOutcome.score} - ${awayOutcome.score}`;
              await notificationService.notifyMatchResult(
                match._id,
                matchTitle,
                scores,
                updatedBy,
                session
              );
            }
          }
        }

        return updatedMatch;
      }
    );
  }

  async deleteMatch(matchId: string): Promise<void> {
    const match = await this.matchRepository.findById(matchId);

    if (!match) {
      throw new AppError('Match not found', StatusCode.NOT_FOUND);
    }

    if (
      match.status !== MatchStatus.SCHEDULED &&
      match.status !== MatchStatus.LIVE
    ) {
      throw new AppError(
        'Match can only be deleted when it is scheduled or live',
        StatusCode.BAD_REQUEST
      );
    }

    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        await this.matchRepository.updateMatch(
          matchId,
          {
            status: MatchStatus.CANCELLED,
          },
          session
        );

        await this.checkAndUpdateMatchGroupStatus(match.groupId, session);
      }
    );
  }

  async getMatchGroupStatistics(
    params: GetMatchGroupStatisticsParams
  ): Promise<MatchGroupStatistic[]> {
    const { startDate, endDate } = params;

    if (endDate < startDate) {
      throw new AppError(
        'End date must be on or after the start date',
        StatusCode.BAD_REQUEST
      );
    }

    return this.matchGroupRepository.getMatchGroupStatistics(params);
  }

  async getMatchParticipants(matchId: string): Promise<
    Array<{
      userId: mongoose.Types.ObjectId;
      totalBetAmount: number;
      predictedScore: {
        home: number;
        away: number;
      };
      user: {
        _id: mongoose.Types.ObjectId;
        personalInfo: {
          firstName: string;
          lastName?: string;
          dateOfBirth: Date;
          avatar: string;
          updatedAt: Date;
        };
      };
    }>
  > {
    const match = await this.matchRepository.findById(matchId);

    if (!match) {
      throw new AppError('Match not found', StatusCode.NOT_FOUND);
    }

    if (!Array.isArray(match.outcomes) || match.outcomes.length === 0) {
      throw new AppError(
        'Match must have outcomes',
        StatusCode.INTERNAL_SERVER_ERROR
      );
    }

    const participants = await this.betRepository.findUsersByMatchId(matchId);

    const homeOutcome = match.outcomes.find(
      o => o && o.as === MatchOutcomeType.HOME
    );
    const awayOutcome = match.outcomes.find(
      o => o && o.as === MatchOutcomeType.AWAY
    );

    if (!homeOutcome || !awayOutcome) {
      throw new AppError(
        'Match must have both HOME and AWAY outcomes',
        StatusCode.INTERNAL_SERVER_ERROR
      );
    }

    const homeOutcomeId = homeOutcome._id;
    const awayOutcomeId = awayOutcome._id;

    if (!homeOutcomeId || !awayOutcomeId) {
      throw new AppError(
        'Match outcomes must have valid outcome IDs',
        StatusCode.INTERNAL_SERVER_ERROR
      );
    }

    return participants.map(participant => {
      const predictedScores = Array.isArray(participant.predictedScore)
        ? participant.predictedScore
        : [];

      const homeScore =
        predictedScores.find(
          ps =>
            ps?.outcomeId &&
            homeOutcomeId &&
            ps.outcomeId.toString() === homeOutcomeId.toString()
        )?.score ?? 0;
      const awayScore =
        predictedScores.find(
          ps =>
            ps?.outcomeId &&
            awayOutcomeId &&
            ps.outcomeId.toString() === awayOutcomeId.toString()
        )?.score ?? 0;

      return {
        ...participant,
        predictedScore: {
          home: homeScore,
          away: awayScore,
        },
      };
    });
  }

  async updateScheduledMatchGroupsToLive(currentTime: Date): Promise<number> {
    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;
        const updatedCount =
          await this.matchGroupRepository.findAndUpdateScheduledToLive(
            currentTime,
            session
          );
        return updatedCount;
      }
    );
  }
}

const matchGroupService = new MatchGroupService();
export default matchGroupService;
