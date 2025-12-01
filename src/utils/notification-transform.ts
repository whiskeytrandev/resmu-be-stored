import {
  NotificationAttachment,
  NotificationDoc,
} from '../models/notification';
import { IdLike } from '../types/like';

export interface TransformedNotificationAttachment {
  url: string;
  filename: string;
  mimeType?: string;
  size?: number;
}

export interface TransformedNotification {
  id: IdLike;
  title: string;
  message: string;
  type: string;
  read: boolean;
  attachments?: TransformedNotificationAttachment[];
  createdAt?: Date;
  updatedAt?: Date;
}

export function transformNotification(
  notification: NotificationDoc,
  options?: {
    includeTimestamps?: boolean;
  }
): TransformedNotification {
  const { includeTimestamps = false } = options || {};

  const transformed: TransformedNotification = {
    id: notification._id,
    title: notification.title,
    message: notification.message,
    type: notification.type,
    read: notification.read,
  };

  if (notification.attachments && notification.attachments.length > 0) {
    transformed.attachments = notification.attachments.map(
      (attachment: NotificationAttachment) => ({
        url: attachment.url,
        filename: attachment.filename,
        mimeType: attachment.mimeType,
        size: attachment.size,
      })
    );
  }

  if (includeTimestamps) {
    transformed.createdAt = notification.createdAt;
    transformed.updatedAt = notification.updatedAt;
  }

  return transformed;
}
