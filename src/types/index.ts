import { Request } from 'express';

import { UserDoc } from '../models/user';

export interface ApiResponse<T = unknown> {
  success: number;
  message?: string;
  data?: T;
  error?: string;
  timestamp?: number;
}

export interface CustomError extends Error {
  statusCode?: number;
  code?: string;
}

export interface CustomRequest extends Request {
  user?: UserDoc;
  startTime?: number;
}

export interface ValidationError {
  field: string;
  message: string;
}

export type FilterOperation =
  | 'eq' // equals
  | 'ne' // not equals
  | 'in' // in array
  | 'nin' // not in array
  | 'gt' // greater than
  | 'gte' // greater than or equal
  | 'lt' // less than
  | 'lte' // less than or equal
  | 'regex' // regex match
  | 'exists' // field exists
  | 'asc' // sort ascending
  | 'desc'; // sort descending

export interface SortOption {
  field: string;
  operation: FilterOperation;
  value?: unknown; // Value for filter operations
}

export interface PaginationOptions {
  page: number;
  limit: number;
  filters?: SortOption[];
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}
