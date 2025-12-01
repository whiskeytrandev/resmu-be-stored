import { z } from 'zod';

export const getReferrerGroupsSchema = z.object({
  params: z.object({
    referreeId: z.string().min(1, 'Referree ID is required'),
  }),
});

export type GetReferrerGroupsInput = z.infer<typeof getReferrerGroupsSchema>;

export const assignUserToGroupSchema = z.object({
  params: z.object({
    userId: z.string().min(1, 'User ID is required'),
  }),
  body: z.object({
    groupId: z.string().min(1, 'Group ID is required'),
  }),
});

export type AssignUserToGroupInput = z.infer<typeof assignUserToGroupSchema>;
