import mongoose, { Document, Schema } from 'mongoose';

import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares';
import { IdLike } from '../types/like';

export interface PersonalInfo {
  firstName: string;
  lastName?: string;
  dateOfBirth: Date;
  avatar: string;
  updatedAt: Date;
}
const personalInfoSchema = new Schema<PersonalInfo>(
  {
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
    },
    lastName: {
      type: String,
      trim: true,
      default: '',
    },
    dateOfBirth: {
      type: Date,
      required: [true, 'Date of birth is required'],
    },
    avatar: {
      type: String,
      default: '',
    },
    updatedAt: { type: Date, default: Date.now },
  },
  {
    _id: false,
  }
);

export interface Wallet {
  balance: number;
  points: number;
  updatedAt: Date;
}
const walletSchema = new Schema<Wallet>(
  {
    balance: {
      type: Number,
      default: 0,
      required: true,
      min: [0, 'Balance must be greater than 0'],
    },
    updatedAt: { type: Date, default: Date.now },
  },
  {
    _id: false,
  }
);

export type UserFlags = {
  isDisabled: boolean;
  isDeleted: boolean;
  isEmailVerified: boolean;
  isCreatedByAdmin: boolean;
  hasRecentBet: boolean;
};
const userFlagsSchema = new Schema<UserFlags>(
  {
    isDisabled: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    isEmailVerified: { type: Boolean, default: false },
    isCreatedByAdmin: { type: Boolean, default: false },
    hasRecentBet: { type: Boolean, default: false },
  },
  { _id: false }
);

export interface UserDoc extends Document {
  _id: IdLike;
  personalInfo: PersonalInfo;
  email: string;
  password: string;
  role: Role;
  isEmailVerified: boolean;
  emailVerificationToken?: string;
  emailVerificationExpires?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  passwordChangeToken?: string;
  passwordChangeTokenExpires?: Date;
  lastLogin?: Date;
  loginAttempts: number;
  lockUntil?: Date;
  inviteCode: string;
  wallet: Wallet;
  groupId?: IdLike;
  tierId: IdLike;
  flags: UserFlags;
  createdAt: Date;
  updatedAt: Date;
  isLocked: boolean; // Virtual property
  incLoginAttempts(): Promise<mongoose.UpdateWriteOpResult>;
  resetLoginAttempts(): Promise<mongoose.UpdateWriteOpResult>;
}

export enum Role {
  USER = 'user',
  ADMIN = 'admin',
}

const userSchema = new Schema<UserDoc>(
  {
    personalInfo: personalInfoSchema,
    email: {
      type: String,
      required: [true, 'Email is required'],
      index: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        'Please provide a valid email address',
      ],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters long'],
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(Role),
      default: Role.USER,
    },
    emailVerificationToken: {
      type: String,
      select: false,
    },
    emailVerificationExpires: {
      type: Date,
      select: false,
    },
    passwordResetToken: {
      type: String,
      select: false,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
    },
    passwordChangeToken: {
      type: String,
      select: false,
    },
    passwordChangeTokenExpires: {
      type: Date,
      select: false,
    },
    lastLogin: {
      type: Date,
    },
    loginAttempts: {
      type: Number,
      default: 0,
    },
    lockUntil: {
      type: Date,
    },
    inviteCode: {
      type: String,
      required: [true, 'Invite code is required'],
      unique: true,
      sparse: true,
      index: true,
    },
    wallet: {
      type: walletSchema,
      required: [true, 'Wallet is required'],
      select: false,
    },
    flags: {
      type: userFlagsSchema,
      required: [true, 'Flags are required'],
      select: false,
    },
    groupId: {
      type: Schema.Types.ObjectId,
      ref: 'Group',
    },
    tierId: {
      type: Schema.Types.ObjectId,
      ref: 'Tier',
      required: [true, 'Tier ID is required'],
    },
  },
  {
    timestamps: true,
  }
);

// Virtual for checking if account is locked
userSchema.virtual('isLocked').get(function (this: UserDoc) {
  return !!(this.lockUntil && this.lockUntil > new Date());
});

// Instance methods
userSchema.methods.incLoginAttempts = function (this: UserDoc) {
  // If we have a previous lock that has expired, restart at 1
  if (this.lockUntil && this.lockUntil < new Date()) {
    return this.updateOne({
      $unset: { lockUntil: 1 },
      $set: { loginAttempts: 1 },
    });
  }

  const updates: mongoose.UpdateQuery<UserDoc> = { $inc: { loginAttempts: 1 } };

  // If we have hit max attempts and it's not locked, lock the account
  const maxAttempts = 5;
  const lockTime = 10 * 60 * 1000; // 10 minutes

  if (this.loginAttempts + 1 >= maxAttempts && !this.isLocked) {
    updates.$set = { lockUntil: new Date(Date.now() + lockTime) };
  }

  return this.updateOne(updates);
};

userSchema.methods.resetLoginAttempts = function (this: UserDoc) {
  return this.updateOne({
    $unset: { loginAttempts: 1, lockUntil: 1 },
  });
};

userSchema.pre('updateOne', function (next) {
  const wallet = this.get('wallet');

  if (wallet && wallet.balance < 0) {
    return next(new AppError('Insufficient balance', StatusCode.BAD_REQUEST));
  }

  next();
});

// Partial unique index on email: only enforce uniqueness for non-deleted users
userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { 'flags.isDeleted': false },
  }
);

export const User = mongoose.model<UserDoc>('User', userSchema);
