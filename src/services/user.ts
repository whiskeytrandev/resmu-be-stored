import mongoose from 'mongoose';

import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares/error-handler';
import { Group } from '../models/group';
import { Referral } from '../models/referral';
import { Tier } from '../models/tier';
import { Role, User, UserDoc } from '../models/user';
import BetRepository from '../repositories/bet';
import ReferralRepository, {
  GetReferreeStatisticsParams,
  ReferreeStatistic,
} from '../repositories/referral';
import ReferralCommissionRepository, {
  GetReferreeCommissionStatisticsParams,
  ReferreeCommissionStatistic,
} from '../repositories/referral-commission';
import TransactionRepository, {
  GetUserRevenueStatisticsParams,
  UserRevenueStatistic,
} from '../repositories/transaction';
import UserRepository, {
  GetUserRegistrationStatisticsParams,
  ListUsersParams,
  UserRegistrationStatistic,
} from '../repositories/user';
import { PaginatedResponse } from '../types';
import { IdLike } from '../types/like';
import { toDate } from '../utils/format';
import { generateUniqueInviteCode } from '../utils/invite-code';
import { logger } from '../utils/logger';
import PasswordUtil from '../utils/password';
import {
  TransactionContext,
  TransactionWrapper,
} from '../utils/transaction-wrapper';
import emailService from './email';
import groupService from './group';
import notificationService from './notification';

export interface CreateUserParams {
  email: string;
  firstName: string;
  lastName?: string;
  groupId?: string;
  adminId: IdLike;
}

export interface UpdateUserParams {
  userId: string;
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string | Date;
  updatedBy?: IdLike;
}

export interface DailyStatistics {
  invitedUsers: number;
  predictionScore: number;
  referreeLeft: number;
  referreeRight: number;
  commissionCount: number;
  commissionAmount: number;
}

export interface DailyStatisticsWithComparison {
  today: DailyStatistics;
  yesterday: DailyStatistics;
  total: DailyStatistics;
  comparison: {
    invitedUsers: number;
    predictionScore: number;
    referreeLeft: number;
    referreeRight: number;
    commissionCount: number;
    commissionAmount: number;
  };
}

class UserService {
  private userRepository: UserRepository;
  private betRepository: BetRepository;
  private transactionRepository: TransactionRepository;
  private referralCommissionRepository: ReferralCommissionRepository;
  private referralRepository: ReferralRepository;

  constructor() {
    this.userRepository = new UserRepository();
    this.betRepository = new BetRepository();
    this.transactionRepository = new TransactionRepository();
    this.referralCommissionRepository = new ReferralCommissionRepository();
    this.referralRepository = new ReferralRepository();
  }

  async createUser(params: CreateUserParams): Promise<UserDoc> {
    const { email, firstName, lastName, groupId, adminId } = params;

    // Parallel: Check email exists and get admin with tier info using aggregation
    const [existingUser, adminWithTier] = await Promise.all([
      this.userRepository.findByEmail(email),
      User.aggregate([
        {
          $match: {
            _id: new mongoose.Types.ObjectId(adminId),
            role: Role.ADMIN,
          },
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
            preserveNullAndEmptyArrays: false,
          },
        },
        {
          $project: {
            _id: 1,
            role: 1,
            tierId: 1,
            tier: 1,
          },
        },
      ]),
    ]);

    if (existingUser) {
      throw new AppError('Email already registered', StatusCode.CONFLICT);
    }

    if (!adminWithTier || adminWithTier.length === 0) {
      throw new AppError(
        'Administrator account not found',
        StatusCode.NOT_FOUND
      );
    }

    const admin = adminWithTier[0];
    const adminTier = admin.tier;

    if (!adminTier) {
      throw new AppError(
        'Unable to determine user tier level',
        StatusCode.NOT_FOUND
      );
    }

    // Get next tier (order + 1) or lowest tier in one query using aggregation
    const tierResult = await Tier.aggregate([
      {
        $facet: {
          nextTier: [
            {
              $match: {
                order: adminTier.order + 1,
              },
            },
            {
              $limit: 1,
            },
          ],
          lowestTier: [
            {
              $sort: { order: 1 },
            },
            {
              $limit: 1,
            },
          ],
        },
      },
      {
        $project: {
          userTier: {
            $cond: {
              if: { $gt: [{ $size: '$nextTier' }, 0] },
              then: { $arrayElemAt: ['$nextTier', 0] },
              else: { $arrayElemAt: ['$lowestTier', 0] },
            },
          },
        },
      },
    ]);

    if (!tierResult || tierResult.length === 0 || !tierResult[0].userTier) {
      throw new AppError('No tier available', StatusCode.NOT_FOUND);
    }

    const userTier = tierResult[0].userTier;

    const generatedPassword = PasswordUtil.generateStrongPassword();
    const hashedPassword = await PasswordUtil.hash(generatedPassword);
    const newUserInviteCode = await generateUniqueInviteCode();

    let createdUser: UserDoc | null = null;

    const result = await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        const newUser = new User({
          email: email.toLowerCase(),
          password: hashedPassword,
          personalInfo: {
            firstName,
            lastName: lastName || '',
            dateOfBirth: new Date('1990-01-01'),
            avatar: '',
            updatedAt: new Date(),
          },
          inviteCode: newUserInviteCode,
          tierId: new mongoose.Types.ObjectId(userTier._id),
          groupId: groupId ? new mongoose.Types.ObjectId(groupId) : undefined,
          wallet: {
            balance: 1000,
            updatedAt: new Date(),
          },
          flags: {
            isEmailVerified: false,
            isDisabled: false,
            isDeleted: false,
            isCreatedByAdmin: true,
          },
          role: Role.USER,
        });

        await newUser.save({ session });

        const referral = new Referral({
          referrerId: new mongoose.Types.ObjectId(admin._id),
          referreeId: newUser._id,
        });

        await Promise.all([
          referral.save({ session }),
          groupService.createUserGroups(newUser._id, session),
        ]);

        return newUser;
      }
    );

    createdUser = result as UserDoc;

    try {
      await emailService.sendAdminCreatedUserEmail({
        name: `${firstName} ${lastName || ''}`.trim(),
        email: email,
        password: generatedPassword,
      });
    } catch (emailError) {
      logger.error('Failed to send account creation email', {
        userId: createdUser._id,
        email,
        error: (emailError as Error).message,
      });

      await TransactionWrapper.withTransaction(
        async (context: TransactionContext) => {
          const { session } = context;
          await Promise.all([
            User.findByIdAndDelete(createdUser!._id, { session }),
            Referral.deleteOne({ referreeId: createdUser!._id }, { session }),
            Group.deleteMany({ ownerId: createdUser!._id }, { session }),
          ]);
        }
      );

      throw new AppError(
        'Unable to send account creation email. Please try again later.',
        StatusCode.INTERNAL_SERVER_ERROR
      );
    }

    return createdUser;
  }

  async listUsers(
    params: ListUsersParams
  ): Promise<PaginatedResponse<UserDoc>> {
    return this.userRepository.listUsers(params);
  }

  async getUserById(userId: string): Promise<UserDoc> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new AppError('User not found', StatusCode.NOT_FOUND);
    }
    return user;
  }

  async updateUser(params: UpdateUserParams): Promise<UserDoc> {
    const { userId, firstName, lastName, dateOfBirth, updatedBy } = params;

    const user = await this.userRepository.findById(userId);
    if (!user || user.flags.isDeleted) {
      throw new AppError('User not found', StatusCode.NOT_FOUND);
    }

    const changes: Record<string, { old: unknown; new: unknown }> = {};

    if (firstName !== undefined && firstName !== user.personalInfo.firstName) {
      changes.firstName = {
        old: user.personalInfo.firstName,
        new: firstName,
      };
      user.personalInfo.firstName = firstName;
      user.personalInfo.updatedAt = new Date();
    }

    if (lastName !== undefined && lastName !== user.personalInfo.lastName) {
      changes.lastName = {
        old: user.personalInfo.lastName,
        new: lastName,
      };
      user.personalInfo.lastName = lastName;
      user.personalInfo.updatedAt = new Date();
    }

    if (dateOfBirth !== undefined) {
      const newDateOfBirth = toDate(dateOfBirth);
      if (
        newDateOfBirth.getTime() !== user.personalInfo.dateOfBirth.getTime()
      ) {
        changes.dateOfBirth = {
          old: user.personalInfo.dateOfBirth.toISOString().split('T')[0],
          new: newDateOfBirth.toISOString().split('T')[0],
        };
        user.personalInfo.dateOfBirth = newDateOfBirth;
        user.personalInfo.updatedAt = new Date();
      }
    }

    await user.save();

    const updatedUser = await this.userRepository.findById(userId);
    if (!updatedUser) {
      throw new AppError(
        'Unable to update user information. Please try again later.',
        StatusCode.INTERNAL_SERVER_ERROR
      );
    }

    if (updatedBy && Object.keys(changes).length > 0) {
      await notificationService.notifyProfileUpdated(
        updatedUser._id,
        changes,
        updatedBy
      );
    }

    return updatedUser;
  }

  async deleteUser(userId: string): Promise<void> {
    const user = await this.userRepository.findById(userId);
    if (!user || user.flags.isDeleted) {
      throw new AppError('User not found', StatusCode.NOT_FOUND);
    }

    const deletedUser = await this.userRepository.softDeleteUser(userId);
    if (!deletedUser) {
      throw new AppError(
        'Unable to delete user. Please try again later.',
        StatusCode.INTERNAL_SERVER_ERROR
      );
    }
  }

  async getUserStatistics(
    params: GetUserRegistrationStatisticsParams
  ): Promise<UserRegistrationStatistic[]> {
    const { startDate, endDate } = params;

    if (endDate < startDate) {
      throw new AppError(
        'End date must be on or after the start date',
        StatusCode.BAD_REQUEST
      );
    }

    return this.userRepository.getUserRegistrationStatistics(params);
  }

  async getDailyStatistics(
    userId: IdLike
  ): Promise<DailyStatisticsWithComparison> {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const [
      todayInvitedUsers,
      todayPredictionScore,
      todayReferreeLeft,
      todayReferreeRight,
      todayCommissionCount,
      todayCommissionAmount,
      yesterdayInvitedUsers,
      yesterdayPredictionScore,
      yesterdayReferreeLeft,
      yesterdayReferreeRight,
      yesterdayCommissionCount,
      yesterdayCommissionAmount,
      totalInvitedUsers,
      totalPredictionScore,
      totalReferreeLeft,
      totalReferreeRight,
      totalCommissionCount,
      totalCommissionAmount,
    ] = await Promise.all([
      this.userRepository.getDailyReferralCount(userId, today),
      this.betRepository.getDailyPredictionScore(userId, today),
      this.userRepository.getDailyReferralCountByGroupSide(
        userId,
        today,
        'LEFT'
      ),
      this.userRepository.getDailyReferralCountByGroupSide(
        userId,
        today,
        'RIGHT'
      ),
      this.referralCommissionRepository.getDailyCount({
        referrerId: userId,
        date: today,
      }),
      this.referralCommissionRepository.getDailyTotal({
        referrerId: userId,
        date: today,
      }),
      this.userRepository.getDailyReferralCount(userId, yesterday),
      this.betRepository.getDailyPredictionScore(userId, yesterday),
      this.userRepository.getDailyReferralCountByGroupSide(
        userId,
        yesterday,
        'LEFT'
      ),
      this.userRepository.getDailyReferralCountByGroupSide(
        userId,
        yesterday,
        'RIGHT'
      ),
      this.referralCommissionRepository.getDailyCount({
        referrerId: userId,
        date: yesterday,
      }),
      this.referralCommissionRepository.getDailyTotal({
        referrerId: userId,
        date: yesterday,
      }),
      this.userRepository.getTotalReferralCount(userId),
      this.betRepository.getTotalPredictionScore(userId),
      this.userRepository.getTotalReferralCountByGroupSide(userId, 'LEFT'),
      this.userRepository.getTotalReferralCountByGroupSide(userId, 'RIGHT'),
      this.referralCommissionRepository.getTotalCount(userId),
      this.referralCommissionRepository.getTotalAmount(userId),
    ]);

    const todayStats: DailyStatistics = {
      invitedUsers: todayInvitedUsers,
      predictionScore: todayPredictionScore,
      referreeLeft: todayReferreeLeft,
      referreeRight: todayReferreeRight,
      commissionCount: todayCommissionCount,
      commissionAmount: todayCommissionAmount,
    };

    const yesterdayStats: DailyStatistics = {
      invitedUsers: yesterdayInvitedUsers,
      predictionScore: yesterdayPredictionScore,
      referreeLeft: yesterdayReferreeLeft,
      referreeRight: yesterdayReferreeRight,
      commissionCount: yesterdayCommissionCount,
      commissionAmount: yesterdayCommissionAmount,
    };

    const totalStats: DailyStatistics = {
      invitedUsers: totalInvitedUsers,
      predictionScore: totalPredictionScore,
      referreeLeft: totalReferreeLeft,
      referreeRight: totalReferreeRight,
      commissionCount: totalCommissionCount,
      commissionAmount: totalCommissionAmount,
    };

    return {
      today: todayStats,
      yesterday: yesterdayStats,
      total: totalStats,
      comparison: {
        invitedUsers: todayInvitedUsers - yesterdayInvitedUsers,
        predictionScore: todayPredictionScore - yesterdayPredictionScore,
        referreeLeft: todayReferreeLeft - yesterdayReferreeLeft,
        referreeRight: todayReferreeRight - yesterdayReferreeRight,
        commissionCount: todayCommissionCount - yesterdayCommissionCount,
        commissionAmount: todayCommissionAmount - yesterdayCommissionAmount,
      },
    };
  }

  async getUserRevenueStatistics(
    params: GetUserRevenueStatisticsParams
  ): Promise<UserRevenueStatistic[]> {
    const { startDate, endDate } = params;

    if (endDate < startDate) {
      throw new AppError(
        'End date must be on or after the start date',
        StatusCode.BAD_REQUEST
      );
    }

    return this.transactionRepository.getUserRevenueStatistics(params);
  }

  async getReferreeCommissionStatistics(
    params: GetReferreeCommissionStatisticsParams
  ): Promise<ReferreeCommissionStatistic[]> {
    const { startDate, endDate } = params;

    if (endDate < startDate) {
      throw new AppError(
        'End date must be on or after the start date',
        StatusCode.BAD_REQUEST
      );
    }

    return this.referralCommissionRepository.getReferreeCommissionStatistics(
      params
    );
  }

  async getReferreeStatistics(
    params: GetReferreeStatisticsParams
  ): Promise<ReferreeStatistic[]> {
    const { startDate, endDate } = params;

    if (endDate < startDate) {
      throw new AppError(
        'End date must be on or after the start date',
        StatusCode.BAD_REQUEST
      );
    }

    return this.referralRepository.getReferreeStatistics(params);
  }
}

const userService = new UserService();
export default userService;
