import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export enum NotificationType {
  INFO = 'info',
  WARNING = 'warning',
  SUCCESS = 'success',
  ERROR = 'error',
}

export interface NotificationAttachment {
  url: string;
  filename: string;
  mimeType?: string;
  size?: number;
}

export type NotificationFlags = {
  isDeleted: boolean;
};
const notificationFlagsSchema = new Schema<NotificationFlags>(
  {
    isDeleted: { type: Boolean, default: false },
  },
  { _id: false }
);

export interface NotificationDoc extends Document {
  _id: IdLike;
  userId: IdLike;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  attachments?: NotificationAttachment[];
  createdBy: IdLike;
  flags: NotificationFlags;
  createdAt: Date;
  updatedAt: Date;
}

const notificationAttachmentSchema = new Schema<NotificationAttachment>(
  {
    url: {
      type: String,
      required: [true, 'Attachment URL is required'],
    },
    filename: {
      type: String,
      required: [true, 'Attachment filename is required'],
    },
    mimeType: {
      type: String,
    },
    size: {
      type: Number,
      min: [0, 'Size must be greater than or equal to 0'],
    },
  },
  {
    _id: false,
  }
);

const notificationSchema = new Schema<NotificationDoc>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
      maxlength: [10000, 'Message cannot exceed 10000 characters'],
    },
    type: {
      type: String,
      enum: Object.values(NotificationType),
      default: NotificationType.INFO,
      index: true,
    },
    read: {
      type: Boolean,
      default: false,
      index: true,
    },
    attachments: {
      type: [notificationAttachmentSchema],
      default: [],
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Created by is required'],
      index: true,
    },
    flags: {
      type: notificationFlagsSchema,
      required: [true, 'Flags are required'],
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
notificationSchema.index({ createdBy: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, 'flags.isDeleted': 1, createdAt: -1 });

export const Notification = mongoose.model<NotificationDoc>(
  'Notification',
  notificationSchema
);
