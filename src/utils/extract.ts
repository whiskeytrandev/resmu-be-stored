import { PaginationOptions, SortOption } from '../types';

export const extractPaginationOptions = (
  query: Record<string, unknown>
): PaginationOptions => {
  const getNumber = (value: unknown, defaultValue: number): number => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = parseInt(value, 10);
      return isNaN(parsed) ? defaultValue : parsed;
    }
    return defaultValue;
  };

  const result: PaginationOptions = {
    page: getNumber(query.page, 1),
    limit: Math.min(100, Math.max(1, getNumber(query.limit, 10))),
  };

  // Handle filters if provided
  if (query.filters) {
    if (typeof query.filters === 'string') {
      try {
        const parsed = JSON.parse(query.filters);
        result.filters = Array.isArray(parsed)
          ? (parsed as SortOption[])
          : undefined;
      } catch {
        result.filters = undefined;
      }
    } else if (Array.isArray(query.filters)) {
      result.filters = query.filters as unknown as SortOption[];
    } else {
      result.filters = undefined;
    }
  }
  return result;
};
