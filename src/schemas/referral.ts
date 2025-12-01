import { z } from 'zod';

import { paginationQuerySchema } from './base';

export const listReferredUsersSchema = z.object({
  query: paginationQuerySchema.extend({
    groupId: z.string().optional(),
  }),
});
export type ListReferredUsersInput = z.infer<typeof listReferredUsersSchema>;

export const listReferredUsersByReferrerSchema = z.object({
  params: z.object({
    referrerId: z.string().min(1, 'Referrer ID is required'),
  }),
});
export type ListReferredUsersByReferrerInput = z.infer<
  typeof listReferredUsersByReferrerSchema
>;
