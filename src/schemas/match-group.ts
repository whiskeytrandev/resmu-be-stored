import { z } from 'zod';

import { MatchOutcomeType, MatchStatus } from '../models/match';
import { MatchGroupStatus } from '../models/match-group';
import { idParamsSchema } from './base';
import { paginationQuerySchema } from './base';

const matchOutcomeSchema = z.object({
  outcomeId: z.string().min(1, 'Outcome ID is required'),
  as: z.nativeEnum(MatchOutcomeType),
  score: z.number().int().min(0, 'Score must be greater than or equal to 0'),
});

const matchSchema = z.object({
  startTime: z
    .string()
    .datetime('Invalid date format')
    .or(z.date())
    .transform(val => (typeof val === 'string' ? new Date(val) : val)),
  outcomes: z
    .array(matchOutcomeSchema)
    .min(1, 'At least one outcome is required')
    .refine(
      outcomes => {
        const hasHome = outcomes.some(o => o.as === MatchOutcomeType.HOME);
        const hasAway = outcomes.some(o => o.as === MatchOutcomeType.AWAY);
        return hasHome && hasAway;
      },
      {
        message: 'Each match must have both HOME and AWAY teams',
      }
    ),
});

export const createMatchGroupSchema = z.object({
  body: z.object({
    startTime: z
      .string()
      .datetime('Invalid date format')
      .or(z.date())
      .transform(val => (typeof val === 'string' ? new Date(val) : val))
      .refine(date => date > new Date(), 'Start time must be in the future'),
    matches: z.array(matchSchema).min(1, 'At least one match is required'),
  }),
});

export type CreateMatchGroupInput = z.infer<typeof createMatchGroupSchema>;

const updateMatchSchema = z.object({
  id: z.string().min(1, 'Match ID is required'),
  startTime: z
    .string()
    .datetime('Invalid date format')
    .or(z.date())
    .transform(val => (typeof val === 'string' ? new Date(val) : val))
    .optional(),
  outcomes: z
    .array(matchOutcomeSchema)
    .min(1, 'At least one outcome is required')
    .refine(
      outcomes => {
        const hasHome = outcomes.some(o => o.as === MatchOutcomeType.HOME);
        const hasAway = outcomes.some(o => o.as === MatchOutcomeType.AWAY);
        return hasHome && hasAway;
      },
      {
        message: 'Each match must have both HOME and AWAY teams',
      }
    )
    .optional(),
});

export const updateMatchGroupSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Match Group ID is required'),
  }),
  body: z.object({
    startTime: z
      .string()
      .datetime('Invalid date format')
      .or(z.date())
      .transform(val => (typeof val === 'string' ? new Date(val) : val))
      .refine(date => date > new Date(), 'Start time must be in the future')
      .optional(),
    status: z.nativeEnum(MatchGroupStatus).optional(),
    matches: z.array(updateMatchSchema).optional(),
  }),
});

export type UpdateMatchGroupInput = z.infer<typeof updateMatchGroupSchema>;

export const listMatchGroupsSchema = z.object({
  query: paginationQuerySchema.extend({
    includeParticipants: z
      .string()
      .optional()
      .transform(val => val === 'true' || val === '1'),
    participantsLimit: z
      .string()
      .optional()
      .transform(val => (val ? parseInt(val, 10) : 10))
      .refine(val => val > 0 && val <= 100, {
        message: 'Participants limit must be between 1 and 100',
      }),
    includeMatches: z
      .string()
      .optional()
      .transform(val => val === 'true' || val === '1'),
  }),
});

export type ListMatchGroupsInput = z.infer<typeof listMatchGroupsSchema>;

export const deleteMatchGroupSchema = idParamsSchema;

export type DeleteMatchGroupInput = z.infer<typeof deleteMatchGroupSchema>;

// Match operations schemas
export const updateMatchStatusSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Match ID is required'),
  }),
  body: z.object({
    status: z.nativeEnum(MatchStatus),
  }),
});

export type UpdateMatchStatusInput = z.infer<typeof updateMatchStatusSchema>;

export const updateMatchScoreSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Match ID is required'),
  }),
  body: z.object({
    outcomes: z
      .array(matchOutcomeSchema)
      .min(1, 'At least one team is required')
      .refine(
        outcomes => {
          const hasHome = outcomes.some(o => o.as === MatchOutcomeType.HOME);
          const hasAway = outcomes.some(o => o.as === MatchOutcomeType.AWAY);
          return hasHome && hasAway;
        },
        {
          message: 'Each match must have both HOME and AWAY teams',
        }
      ),
  }),
});

export type UpdateMatchScoreInput = z.infer<typeof updateMatchScoreSchema>;

export const deleteMatchSchema = idParamsSchema;

export type DeleteMatchInput = z.infer<typeof deleteMatchSchema>;

export const getMatchGroupStatisticsSchema = z
  .object({
    query: z.object({
      startDate: z
        .string()
        .datetime('Invalid startDate format. Use ISO 8601 format')
        .transform(val => new Date(val)),
      endDate: z
        .string()
        .datetime('Invalid endDate format. Use ISO 8601 format')
        .transform(val => new Date(val)),
      breakdown: z
        .enum(['daily', 'weekly', 'monthly'])
        .optional()
        .describe('Breakdown period: daily, weekly, or monthly'),
    }),
  })
  .refine(data => data.query.endDate >= data.query.startDate, {
    message: 'endDate must be greater than or equal to startDate',
    path: ['query', 'endDate'],
  });
export type GetMatchGroupStatisticsInput = z.infer<
  typeof getMatchGroupStatisticsSchema
>;

export const getMatchParticipantsSchema = idParamsSchema;

export type GetMatchParticipantsInput = z.infer<
  typeof getMatchParticipantsSchema
>;

export const getMatchGroupDetailSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'Match Group ID is required'),
  }),
  query: z
    .object({
      includeParticipants: z
        .string()
        .optional()
        .transform(val => val === 'true' || val === '1'),
      participantsLimit: z
        .string()
        .optional()
        .transform(val => (val ? parseInt(val, 10) : 10))
        .refine(val => val > 0 && val <= 100, {
          message: 'Participants limit must be between 1 and 100',
        }),
      includeMatches: z
        .string()
        .optional()
        .transform(val => val === 'true' || val === '1'),
    })
    .optional(),
});

export type GetMatchGroupDetailInput = z.infer<
  typeof getMatchGroupDetailSchema
>;
