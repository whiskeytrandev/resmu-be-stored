import { z } from 'zod';

import { NotificationType } from '../models/notification';
import { paginationQuerySchema } from './base';

const notificationAttachmentSchema = z.object({
  url: z.string().url('Invalid URL format'),
  filename: z.string().min(1, 'Filename is required'),
  mimeType: z.string().optional(),
  size: z
    .number()
    .int()
    .min(0, 'Size must be greater than or equal to 0')
    .optional(),
});

export const createNotificationSchema = z.object({
  body: z.object({
    userIds: z
      .union([
        z.literal('all'),
        z
          .array(z.string().min(1, 'User ID is required'))
          .min(1, 'At least one user ID is required'),
      ])
      .refine(
        data => {
          if (typeof data === 'string') return data === 'all';
          return Array.isArray(data) && data.length > 0;
        },
        {
          message: 'User IDs must be "all" or a non-empty array',
        }
      ),
    title: z
      .string()
      .min(1, 'Title is required')
      .max(200, 'Title cannot exceed 200 characters')
      .trim(),
    message: z
      .string()
      .min(1, 'Message is required')
      .max(10000, 'Message cannot exceed 10000 characters')
      .trim(),
    type: z.nativeEnum(NotificationType).default(NotificationType.INFO),
    attachments: z.array(notificationAttachmentSchema).optional(),
  }),
});

export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;

export const listNotificationsSchema = z.object({
  query: paginationQuerySchema.extend({
    userId: z.string().min(1, 'User ID is required').optional(),
    read: z
      .string()
      .transform(val => val === 'true')
      .pipe(z.boolean())
      .optional(),
    type: z.nativeEnum(NotificationType).optional(),
  }),
});

export type ListNotificationsInput = z.infer<typeof listNotificationsSchema>;

export const markAsReadSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Notification ID is required'),
  }),
});

export type MarkAsReadInput = z.infer<typeof markAsReadSchema>;

export const deleteNotificationSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Notification ID is required'),
  }),
});

export type DeleteNotificationInput = z.infer<typeof deleteNotificationSchema>;

export const deleteNotificationsSchema = z.object({
  body: z.object({
    notificationIds: z
      .array(z.string().min(1, 'Notification ID is required'))
      .min(1, 'At least one notification ID is required'),
  }),
});

export type DeleteNotificationsInput = z.infer<
  typeof deleteNotificationsSchema
>;

export const updateNotificationSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Notification ID is required'),
  }),
  body: z.object({
    title: z
      .string()
      .min(1, 'Title is required')
      .max(200, 'Title cannot exceed 200 characters')
      .trim()
      .optional(),
    message: z
      .string()
      .min(1, 'Message is required')
      .max(10000, 'Message cannot exceed 10000 characters')
      .trim()
      .optional(),
    type: z.nativeEnum(NotificationType).optional(),
    attachments: z.array(notificationAttachmentSchema).optional(),
  }),
});

export type UpdateNotificationInput = z.infer<typeof updateNotificationSchema>;
