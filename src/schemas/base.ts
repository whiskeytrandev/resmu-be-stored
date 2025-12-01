import { z } from 'zod';

export const idParamsSchema = z.object({
  params: z.object({
    id: z.string().min(1, 'ID is required'),
  }),
});
export type IdParams = z.infer<typeof idParamsSchema>;

// Filter operation types
const filterOperationSchema = z.enum([
  'eq', // equals
  'ne', // not equals
  'in', // in array
  'nin', // not in array
  'gt', // greater than
  'gte', // greater than or equal
  'lt', // less than
  'lte', // less than or equal
  'regex', // regex match
  'exists', // field exists
  'asc', // sort ascending
  'desc', // sort descending
]);

// Filter/sort option schema (single item)
export const filterOptionSchema = z.object({
  field: z.string().min(1, 'Field is required'),
  operation: filterOperationSchema,
  value: z.unknown().optional(), // Value for filter operations (not needed for sort operations)
});

// Filter/sort options schema (array)
export const filterOptionsSchema = z
  .array(filterOptionSchema)
  .min(1, 'At least one filter/sort option is required');

export const paginationQuerySchema = z.object({
  search: z.string().optional(),
  page: z
    .string()
    .optional()
    .transform(val => (val ? parseInt(val, 10) : 1))
    .refine(val => val > 0, 'Page must be greater than 0'),
  limit: z
    .string()
    .optional()
    .transform(val => (val ? parseInt(val, 10) : 10))
    .refine(val => val > 0 && val <= 100, 'Limit must be between 1 and 100'),
  filters: z.preprocess(val => {
    if (!val) return undefined;
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') {
      try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) ? parsed : undefined;
      } catch {
        return undefined;
      }
    }
    return undefined;
  }, filterOptionsSchema.optional()),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
