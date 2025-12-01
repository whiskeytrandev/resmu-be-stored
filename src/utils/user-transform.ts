import { GroupDoc } from '../models/group';
import { TierDoc } from '../models/tier';
import { UserDoc } from '../models/user';
import { IdLike } from '../types/like';
import { TransformedGroup, transformGroup } from './group-transform';
import { TransformedTier, transformTier } from './tier-transform';

export interface TransformedUser {
  id: IdLike;
  email: string;
  personalInfo: {
    firstName: string;
    lastName?: string;
    dateOfBirth: Date;
    avatar: string;
    updatedAt: Date;
  };
  inviteCode: string;
  role: string;
  flags: {
    isEmailVerified: boolean;
    // isDisabled: boolean;
    // isDeleted: boolean;
    // isCreatedByAdmin: boolean;
    hasRecentBet: boolean;
  };
  wallet?: {
    balance: number;
    updatedAt: Date;
  };
  // tierId?: IdLike;
  tier?: TransformedTier;
  // groupId?: IdLike;
  group?: TransformedGroup;
  ownedGroups?: TransformedGroup[];
  referralCount?: number;
  totalCommissionMake?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface TransformedUserWithTokens extends TransformedUser {
  tokens?: {
    accessToken: string;
    refreshToken: string;
  };
}

/**
 * Transform user document to client-friendly format
 * Keeps nested structure (personalInfo, wallet, flags, etc.)
 */
export function transformUser(
  user: UserDoc,
  options?: {
    includeWallet?: boolean;
    includeTimestamps?: boolean;
    tier?: TierDoc | null;
    group?: GroupDoc | null;
    ownedGroups?: Array<GroupDoc>;
  }
): TransformedUser {
  const {
    includeWallet = false,
    includeTimestamps = false,
    tier,
    group,
    ownedGroups,
  } = options || {};

  const transformed: TransformedUser = {
    id: user._id,
    email: user.email,
    personalInfo: {
      firstName: user.personalInfo.firstName,
      lastName: user.personalInfo.lastName,
      dateOfBirth: user.personalInfo.dateOfBirth,
      avatar: user.personalInfo.avatar,
      updatedAt: user.personalInfo.updatedAt,
    },
    inviteCode: user.inviteCode,
    role: user.role,
    flags: {
      isEmailVerified: user.flags.isEmailVerified,
      // isDisabled: user.flags.isDisabled,
      // isDeleted: user.flags.isDeleted,
      // isCreatedByAdmin: user.flags.isCreatedByAdmin,
      hasRecentBet: user.flags.hasRecentBet,
    },
  };

  if (includeWallet && user.wallet) {
    transformed.wallet = {
      balance: user.wallet.balance,
      updatedAt: user.wallet.updatedAt,
    };
  }

  // Always include tierId and groupId as IDs
  // if (user.tierId) {
  //   transformed.tierId = user.tierId;
  // }

  // if (user.groupId) {
  //   transformed.groupId = user.groupId;
  // }

  // Include full tier and group objects if provided
  if (tier) {
    transformed.tier = transformTier(tier);
  }

  if (group) {
    transformed.group = transformGroup(group);
  }

  if (ownedGroups !== undefined) {
    transformed.ownedGroups = ownedGroups.map(g => transformGroup(g));
  }

  if (includeTimestamps) {
    transformed.createdAt = user.createdAt;
    transformed.updatedAt = user.updatedAt;
  }

  if (
    (user as UserDoc & { referralCount?: number }).referralCount !== undefined
  ) {
    transformed.referralCount = (
      user as UserDoc & { referralCount?: number }
    ).referralCount;
  }

  if (
    (user as UserDoc & { totalCommissionMake?: number }).totalCommissionMake !==
    undefined
  ) {
    transformed.totalCommissionMake = (
      user as UserDoc & { totalCommissionMake?: number }
    ).totalCommissionMake;
  }

  return transformed;
}
