import { SortOption } from '../types';
import { logger } from './logger';

/**
 * Builds a MongoDB sort object from an array of filter/sort options
 * Only processes options with 'asc' or 'desc' operations
 * @param filterOptions Array of filter/sort options (only sort operations will be processed)
 * @returns MongoDB sort object
 */
export function buildSortObject(
  filterOptions: SortOption[]
): Record<string, 1 | -1> {
  const sortObj: Record<string, 1 | -1> = {};

  filterOptions.forEach(option => {
    if (option.operation === 'asc' || option.operation === 'desc') {
      sortObj[option.field] = option.operation === 'desc' ? -1 : 1;
    }
  });

  return sortObj;
}

/**
 * Builds a MongoDB filter object from an array of filter/sort options
 * Only processes filter operations (excludes 'asc' and 'desc' sort operations)
 * @param filterOptions Array of filter/sort options (only filter operations will be processed)
 * @returns MongoDB filter object
 */
export function buildFilterObject(
  filterOptions: SortOption[]
): Record<string, unknown> {
  const filterObj: Record<string, unknown> = {};

  filterOptions.forEach(filterOption => {
    const { field, operation, value } = filterOption;

    switch (operation) {
      case 'eq':
        filterObj[field] = value;
        break;
      case 'ne':
        filterObj[field] = { $ne: value };
        break;
      case 'in':
        filterObj[field] = { $in: Array.isArray(value) ? value : [value] };
        break;
      case 'nin':
        filterObj[field] = { $nin: Array.isArray(value) ? value : [value] };
        break;
      case 'gt':
        filterObj[field] = { $gt: value };
        break;
      case 'gte':
        filterObj[field] = { $gte: value };
        break;
      case 'lt':
        filterObj[field] = { $lt: value };
        break;
      case 'lte':
        filterObj[field] = { $lte: value };
        break;
      case 'regex':
        filterObj[field] = { $regex: value, $options: 'i' };
        break;
      case 'exists':
        filterObj[field] = { $exists: value !== false };
        break;
      // Skip sort operations
      case 'asc':
      case 'desc':
        break;
      default:
        logger.warn(`Unknown filter operation: ${operation}`);
    }
  });

  return filterObj;
}

/**
 * Extracts sort operations from filters and builds a MongoDB sort object
 * @param filters Array of filter/sort options
 * @returns MongoDB sort object
 */
export function extractSortFromFilters(
  filters?: SortOption[]
): Record<string, 1 | -1> {
  if (!filters || filters.length === 0) {
    return {};
  }

  const sortOptions = filters.filter(
    f => f.operation === 'asc' || f.operation === 'desc'
  );

  if (sortOptions.length === 0) {
    return {};
  }

  return buildSortObject(sortOptions);
}

/**
 * Extracts filter operations (excluding sort) from filters and builds a MongoDB filter object
 * @param filters Array of filter/sort options
 * @returns MongoDB filter object
 */
export function extractFiltersFromOptions(
  filters?: SortOption[]
): Record<string, unknown> {
  if (!filters || filters.length === 0) {
    return {};
  }

  // Exclude sort operations (asc, desc) from filters
  const filterOptions = filters.filter(
    f => f.operation !== 'asc' && f.operation !== 'desc'
  );

  if (filterOptions.length === 0) {
    return {};
  }

  return buildFilterObject(filterOptions);
}

/**
 * Combines existing filter with pagination filters
 * @param existingFilter Existing MongoDB filter object
 * @param paginationOptions Pagination options containing filter information
 * @returns Combined MongoDB filter object
 */
export function combineFilters(
  existingFilter: Record<string, unknown>,
  paginationOptions: {
    filters?: SortOption[];
  }
): Record<string, unknown> {
  const paginationFilters = extractFiltersFromOptions(
    paginationOptions.filters
  );

  return {
    ...existingFilter,
    ...paginationFilters,
  };
}
