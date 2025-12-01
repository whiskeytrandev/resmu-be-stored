import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export enum DeviceType {
  MOBILE = 'mobile',
  DESKTOP = 'desktop',
  TABLET = 'tablet',
  UNKNOWN = 'unknown',
}

export interface DeviceDoc extends Document {
  _id: IdLike;
  userId: IdLike;
  deviceId: string; // Unique identifier for device
  deviceName: string; // User-friendly device name
  deviceType: DeviceType;
  browser: string;
  os: string;
  ipAddress: string;
  location?: {
    country?: string;
    region?: string;
    city?: string;
  };
  refreshToken: string; // Hashed refresh token
  isActive: boolean;
  lastUsed: Date;
  createdAt: Date;
  updatedAt: Date;
}

const deviceSchema = new Schema<DeviceDoc>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    deviceId: {
      type: String,
      required: true,
    },
    deviceName: {
      type: String,
      required: true,
      trim: true,
      maxlength: [100, 'Device name cannot exceed 100 characters'],
    },
    deviceType: {
      type: String,
      enum: Object.values(DeviceType),
      default: DeviceType.UNKNOWN,
    },
    browser: {
      type: String,
      required: true,
      trim: true,
    },
    os: {
      type: String,
      required: true,
      trim: true,
    },
    ipAddress: {
      type: String,
      required: true,
    },
    location: {
      country: String,
      region: String,
      city: String,
    },
    refreshToken: {
      type: String,
      unique: true,
      required: true,
      select: false, // Don't include in queries by default
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastUsed: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Auto-remove inactive devices after 30 days
deviceSchema.index(
  { lastUsed: 1 },
  {
    expireAfterSeconds: 30 * 24 * 60 * 60, // 30 days
    partialFilterExpression: { isActive: false },
  }
);

export const Device = mongoose.model<DeviceDoc>('Device', deviceSchema);
