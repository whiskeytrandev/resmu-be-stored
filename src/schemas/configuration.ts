import { z } from 'zod';

export const getConfigurationSchema = z.object({});

export type GetConfigurationInput = z.infer<typeof getConfigurationSchema>;

export const updateConfigurationSchema = z.object({
  body: z.object({
    insurance: z
      .object({
        specificRate: z
          .number()
          .min(0, 'Specific insurance rate must be greater than or equal to 0')
          .max(1, 'Specific insurance rate must be less than or equal to 1')
          .optional(),
        fullCoverageRate: z
          .number()
          .min(
            0,
            'Full coverage insurance rate must be greater than or equal to 0'
          )
          .max(
            1,
            'Full coverage insurance rate must be less than or equal to 1'
          )
          .optional(),
      })
      .optional(),
    conversionRate: z
      .number()
      .min(0, 'Conversion rate must be greater than or equal to 0')
      .optional(),
  }),
});

export type UpdateConfigurationInput = z.infer<
  typeof updateConfigurationSchema
>;
