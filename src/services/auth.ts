import fs from 'fs';
import mongoose from 'mongoose';
import path from 'path';

import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares/error-handler';
import { GroupDoc } from '../models/group';
import { NotificationType } from '../models/notification';
import { Referral } from '../models/referral';
import { Tier, TierDoc } from '../models/tier';
import { Role, User, UserDoc } from '../models/user';
import GroupRepository from '../repositories/group';
import { DeviceInfo, LocationInfo } from '../utils/device';
import { toDate } from '../utils/format';
import { generateUniqueInviteCode } from '../utils/invite-code';
import jwtUtil from '../utils/jwt';
import { logger } from '../utils/logger';
import PasswordUtil from '../utils/password';
import {
  TransactionContext,
  TransactionWrapper,
} from '../utils/transaction-wrapper';
import deviceService from './device';
import emailService from './email';
import groupService from './group';
import notificationService from './notification';

export interface RegisterParams {
  email: string;
  firstName: string;
  lastName?: string;
  dateOfBirth: string | Date;
  password: string;
  inviteCode: string;
}

export interface LoginParams {
  email: string;
  password: string;
  fromLocal?: boolean;
  rememberMe?: boolean;
  deviceInfo?: DeviceInfo;
  location?: LocationInfo;
}

export interface ForgotPasswordParams {
  email: string;
}

export interface ResetPasswordParams {
  token: string;
  newPassword: string;
}

export interface ChangePasswordParams {
  userId: string;
  currentPassword: string;
  newPassword: string;
}

export interface DisableAccountParams {
  userId: string;
}

export interface VerifyEmailParams {
  token: string;
}

export interface UpdateProfileParams {
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string | Date;
  avatar?: string;
}

class AuthService {
  async register(params: RegisterParams): Promise<{
    user: UserDoc;
    tokens: { accessToken: string; refreshToken: string };
  }> {
    const { email, firstName, lastName, dateOfBirth, password, inviteCode } =
      params;

    // Find referrer by invite code
    const referrer = await User.findOne({ inviteCode }).select(
      '+wallet +tierId'
    );
    if (!referrer) {
      throw new AppError('Invalid invite code', StatusCode.BAD_REQUEST);
    }

    // Check if email already exists (only for non-deleted users)
    const existingUser = await User.findOne({
      email: email.toLowerCase(),
      'flags.isDeleted': false,
    }).select('+flags');
    if (existingUser) {
      throw new AppError('Email already registered', StatusCode.CONFLICT);
    }

    // Get referrer's tier
    const referrerTier = await Tier.findById(referrer.tierId);
    if (!referrerTier) {
      throw new AppError('Referrer tier not found', StatusCode.NOT_FOUND);
    }

    // Find next tier (referrer tier order + 1), or lowest tier if no next tier
    let userTier = await Tier.findOne({ order: referrerTier.order + 1 });
    if (!userTier) {
      // Get lowest tier (order 0 or minimum order)
      userTier = await Tier.findOne().sort({ order: 1 });
      if (!userTier) {
        throw new AppError('No tier available', StatusCode.NOT_FOUND);
      }
    }

    // Generate unique invite code for new user
    const newUserInviteCode = await generateUniqueInviteCode();

    // Generate email verification token
    const {
      token: verificationToken,
      hashedToken,
      expiresAt,
    } = PasswordUtil.generateTokenWithExpiry(24 * 60); // 24 hours

    // Hash password
    const hashedPassword = await PasswordUtil.hash(password);

    // Create user within transaction
    const result = await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        const { session } = context;

        // Create new user
        const newUser = new User({
          email: email.toLowerCase(),
          password: hashedPassword,
          personalInfo: {
            firstName,
            lastName: lastName || '',
            dateOfBirth: toDate(dateOfBirth),
            avatar: '',
            updatedAt: new Date(),
          },
          inviteCode: newUserInviteCode,
          tierId: userTier!._id,
          wallet: {
            balance: 1000,
            updatedAt: new Date(),
          },
          flags: {
            isEmailVerified: false,
            isDisabled: false,
            isDeleted: false,
          },
          emailVerificationToken: hashedToken,
          emailVerificationExpires: expiresAt,
          role: Role.USER,
        });

        await newUser.save({ session });

        // Create referral relationship
        const referral = new Referral({
          referrerId: referrer._id,
          referreeId: newUser._id,
        });
        await referral.save({ session });

        // Create groups for new user
        await groupService.createUserGroups(newUser._id, session);

        // Send notification to referrer
        const newUserName = `${firstName} ${lastName || ''}`.trim();
        await notificationService.createNotification({
          userIds: [referrer._id],
          title: 'New User Registered with Your Invite Code',
          message: `**${newUserName}** (${newUser.email}) has successfully registered using your invite code.`,
          type: NotificationType.SUCCESS,
          createdBy: referrer._id,
        });

        // Generate tokens
        const tokens = jwtUtil.generateTokenPair({
          userId: newUser._id,
          email: newUser.email,
          role: newUser.role,
        });

        return { user: newUser, tokens, verificationToken };
      }
    );

    // Send verification email (outside transaction)
    try {
      await emailService.sendVerificationEmail({
        name: firstName,
        email: email.toLowerCase(),
        verificationToken: result.verificationToken,
      });
    } catch (error) {
      logger.error('Failed to send verification email', {
        email: email.toLowerCase(),
        error: (error as Error).message,
      });
      // Don't throw error - user is already created
    }

    return {
      user: result.user,
      tokens: result.tokens,
    };
  }

  async login(params: LoginParams): Promise<{
    user: UserDoc;
    tokens: { accessToken: string; refreshToken: string };
  }> {
    const { email, password } = params;

    // Find user with password and flags (only non-deleted users)
    const user = await User.findOne({
      email: email.toLowerCase(),
      'flags.isDeleted': false,
    })
      .select('+password +flags')
      .populate('tierId');

    if (!user) {
      throw new AppError('Invalid email or password', StatusCode.UNAUTHORIZED);
    }

    // Check if account is locked
    if (user.isLocked) {
      throw new AppError(
        'Account is temporarily locked. Please try again later.',
        StatusCode.FORBIDDEN
      );
    }

    // Check if account is disabled
    if (user.flags.isDisabled) {
      throw new AppError(
        'Account is disabled. Please contact support.',
        StatusCode.FORBIDDEN
      );
    }

    // Verify password
    const isPasswordValid = await PasswordUtil.compare(password, user.password);
    if (!isPasswordValid) {
      // Increment login attempts
      await user.incLoginAttempts();
      throw new AppError('Invalid email or password', StatusCode.UNAUTHORIZED);
    }

    // Reset login attempts on successful login
    await user.resetLoginAttempts();

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate tokens
    const tokens = jwtUtil.generateTokenPair({
      userId: user._id,
      email: user.email,
      role: user.role,
    });

    // Create or update device if device info is provided
    if (params.deviceInfo) {
      try {
        await deviceService.createOrUpdateDevice({
          userId: user._id,
          deviceInfo: params.deviceInfo,
          refreshToken: tokens.refreshToken,
          location: params.location,
        });
      } catch (error) {
        // Log error but don't fail the login process
        logger.warn('Failed to create/update device', {
          userId: user._id,
          error: (error as Error).message,
        });
      }
    }

    return { user, tokens };
  }

  async forgotPassword(params: ForgotPasswordParams): Promise<void> {
    const { email } = params;

    // Find user (only non-deleted users)
    const user = await User.findOne({
      email: email.toLowerCase(),
      'flags.isDeleted': false,
    }).select('+passwordResetToken +passwordResetExpires +flags');

    if (!user) {
      // Don't reveal if user exists for security
      return;
    }

    // Check if email is verified (required for password reset)
    if (!user.flags.isEmailVerified) {
      throw new AppError(
        'Please verify your email address before resetting your password',
        StatusCode.FORBIDDEN
      );
    }

    // Generate password reset token
    const {
      token: resetToken,
      hashedToken,
      expiresAt,
    } = PasswordUtil.generateTokenWithExpiry(60); // 1 hour

    // Save hashed token to user
    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = expiresAt;
    await user.save();

    // Send password reset email
    try {
      await emailService.sendPasswordResetEmail({
        name: user.personalInfo.firstName,
        email: user.email,
        resetToken,
      });
    } catch (error) {
      logger.error('Failed to send password reset email', {
        email: user.email,
        error: (error as Error).message,
      });
      throw new AppError(
        'Unable to send password reset email. Please try again later.',
        StatusCode.INTERNAL_SERVER_ERROR
      );
    }
  }

  async resetPassword(params: ResetPasswordParams): Promise<void> {
    const { token, newPassword } = params;

    // Hash the token to compare with stored hash
    const hashedToken = PasswordUtil.hashToken(token);

    // Find user with valid reset token (only non-deleted users)
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
      'flags.isDeleted': false,
    }).select('+passwordResetToken +passwordResetExpires +flags');

    if (!user) {
      throw new AppError(
        'Password reset link is invalid or has expired. Please request a new one.',
        StatusCode.BAD_REQUEST
      );
    }

    // Hash new password
    const hashedPassword = await PasswordUtil.hash(newPassword);

    // Update password and clear reset token
    user.password = hashedPassword;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    await notificationService.createNotification({
      userIds: [user._id],
      title: 'Password Reset Successful',
      message:
        'Your password has been successfully reset. If you did not perform this action, please contact support immediately.',
      type: NotificationType.SUCCESS,
      createdBy: user._id,
    });
  }

  async changePassword(params: ChangePasswordParams): Promise<void> {
    const { userId, currentPassword, newPassword } = params;

    // Find user with password (only non-deleted users)
    const user = await User.findById(userId).select('+password +flags');

    if (!user || user.flags.isDeleted) {
      throw new AppError('User not found', StatusCode.NOT_FOUND);
    }

    // Check if account is disabled
    if (user.flags.isDisabled) {
      throw new AppError(
        'Account is disabled. Please contact support.',
        StatusCode.FORBIDDEN
      );
    }

    // Verify current password
    const isCurrentPasswordValid = await PasswordUtil.compare(
      currentPassword,
      user.password
    );
    if (!isCurrentPasswordValid) {
      throw new AppError(
        'Current password is incorrect',
        StatusCode.UNAUTHORIZED
      );
    }

    // Check if new password is different from current password
    const isSamePassword = await PasswordUtil.compare(
      newPassword,
      user.password
    );
    if (isSamePassword) {
      throw new AppError(
        'New password must be different from current password',
        StatusCode.BAD_REQUEST
      );
    }

    // Hash new password
    const hashedPassword = await PasswordUtil.hash(newPassword);

    // Update password
    user.password = hashedPassword;
    await user.save();

    await notificationService.createNotification({
      userIds: [user._id],
      title: 'Password Changed Successfully',
      message:
        'Your password has been successfully changed. If you did not perform this action, please contact support immediately.',
      type: NotificationType.SUCCESS,
      createdBy: user._id,
    });
  }

  async disableAccount(params: DisableAccountParams): Promise<void> {
    const { userId } = params;

    // Find user (only non-deleted users)
    const user = await User.findById(userId).select('+flags');

    if (!user || user.flags.isDeleted) {
      throw new AppError('User not found', StatusCode.NOT_FOUND);
    }

    // Check if account is already disabled
    if (user.flags.isDisabled) {
      throw new AppError('Account is already disabled', StatusCode.BAD_REQUEST);
    }

    // Disable the account
    user.flags.isDisabled = true;
    await user.save();

    await notificationService.createNotification({
      userIds: [user._id],
      title: 'Account Disabled',
      message:
        'Your account has been disabled. You will not be able to log in until your account is reactivated. Please contact support if you need to reactivate your account.',
      type: NotificationType.WARNING,
      createdBy: user._id,
    });
  }

  async verifyEmail(params: VerifyEmailParams): Promise<void> {
    const { token } = params;

    // Hash the token to compare with stored hash
    const hashedToken = PasswordUtil.hashToken(token);

    // Find user with valid verification token (only non-deleted users)
    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpires: { $gt: new Date() },
      'flags.isDeleted': false,
    }).select('+emailVerificationToken +emailVerificationExpires +flags');

    if (!user) {
      throw new AppError(
        'Email verification link is invalid or has expired. Please request a new verification email.',
        StatusCode.BAD_REQUEST
      );
    }

    // Mark email as verified and clear token
    user.flags.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    await notificationService.createNotification({
      userIds: [user._id],
      title: 'Email Verified',
      message: 'Your email address has been successfully verified. Thank you!',
      type: NotificationType.SUCCESS,
      createdBy: user._id,
    });
  }

  async getProfile(userId: string): Promise<{
    user: UserDoc;
    tier?: TierDoc | null;
    group?: GroupDoc | null;
    ownedGroups: GroupDoc[];
  }> {
    const userObjectId = new mongoose.Types.ObjectId(userId);

    const result = await User.aggregate([
      {
        $match: { _id: userObjectId },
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
        $lookup: {
          from: 'groups',
          localField: 'groupId',
          foreignField: '_id',
          as: 'group',
        },
      },
      {
        $lookup: {
          from: 'groups',
          localField: '_id',
          foreignField: 'ownerId',
          as: 'ownedGroups',
        },
      },
      {
        $project: {
          _id: 1,
          email: 1,
          personalInfo: 1,
          role: 1,
          inviteCode: 1,
          tierId: 1,
          groupId: 1,
          lastLogin: 1,
          createdAt: 1,
          updatedAt: 1,
          wallet: 1,
          flags: 1,
          tier: { $arrayElemAt: ['$tier', 0] },
          group: { $arrayElemAt: ['$group', 0] },
          ownedGroups: 1,
        },
      },
    ]);

    if (!result || result.length === 0) {
      throw new AppError('User not found', StatusCode.NOT_FOUND);
    }

    const userData = result[0];
    const user = new User(userData);
    user.isNew = false;

    return {
      user: user as UserDoc,
      tier: userData.tier || null,
      group: userData.group || null,
      ownedGroups: userData.ownedGroups || [],
    };
  }

  async logout(params: {
    userId: string;
    refreshToken?: string;
    deviceId?: string;
  }): Promise<void> {
    // Deactivate device if refresh token or deviceId is provided
    if (params.refreshToken || params.deviceId) {
      try {
        await deviceService.deactivateDevice({
          userId: params.userId,
          refreshToken: params.refreshToken,
          deviceId: params.deviceId,
        });
      } catch (error) {
        // Log error but don't fail the logout process
        logger.warn('Failed to deactivate device', {
          userId: params.userId,
          error: (error as Error).message,
        });
      }
    }
  }

  async updateProfile(
    userId: string,
    params: UpdateProfileParams
  ): Promise<{ user: UserDoc; ownedGroups: GroupDoc[] }> {
    const user = await User.findById(userId).select('+flags');

    if (!user) {
      throw new AppError('User not found', StatusCode.NOT_FOUND);
    }

    // Update personal info if provided
    if (params.firstName !== undefined) {
      user.personalInfo.firstName = params.firstName;
      user.personalInfo.updatedAt = new Date();
    }

    if (params.lastName !== undefined) {
      user.personalInfo.lastName = params.lastName || '';
      user.personalInfo.updatedAt = new Date();
    }

    if (params.dateOfBirth !== undefined) {
      user.personalInfo.dateOfBirth = toDate(params.dateOfBirth);
      user.personalInfo.updatedAt = new Date();
    }

    if (params.avatar !== undefined) {
      // Delete old avatar file if exists
      if (user.personalInfo.avatar && user.personalInfo.avatar !== '') {
        try {
          // Remove leading slash if present to get relative path
          const oldAvatarPath = user.personalInfo.avatar.startsWith('/')
            ? user.personalInfo.avatar.slice(1)
            : user.personalInfo.avatar;

          const fullPath = path.join(process.cwd(), oldAvatarPath);
          if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
            logger.debug('Deleted old avatar file', { path: oldAvatarPath });
          }
        } catch (error) {
          logger.warn('Failed to delete old avatar file', {
            path: user.personalInfo.avatar,
            error: (error as Error).message,
          });
          // Don't throw error - continue with update
        }
      }

      user.personalInfo.avatar = params.avatar;
      user.personalInfo.updatedAt = new Date();
    }

    await user.save();

    // Return updated user with populated fields and owned groups
    const [updatedUser, ownedGroups] = await Promise.all([
      User.findById(userId)
        .select('+wallet +flags')
        .populate('tierId')
        .populate('groupId'),
      new GroupRepository().findByOwnerId(userId),
    ]);

    if (!updatedUser) {
      throw new AppError('User not found', StatusCode.NOT_FOUND);
    }

    return {
      user: updatedUser,
      ownedGroups,
    };
  }
}

const authService = new AuthService();

export default authService;
