import { NextFunction, Request, Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { ApiResponse, CustomError } from '../types';
import { logger } from '../utils/logger';

export class AppError extends Error implements CustomError {
  statusCode: StatusCode;

  constructor(
    message: string,
    statusCode: StatusCode = StatusCode.INTERNAL_SERVER_ERROR
  ) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'AppError';

    // Maintains proper stack trace for where our error was thrown
    Error.captureStackTrace(this, AppError);
  }
}

/**
 * Global error handling middleware
 */
export function errorHandler(
  error: CustomError,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  let statusCode = error.statusCode || StatusCode.INTERNAL_SERVER_ERROR;
  let message = error.message || 'Internal Server Error';

  // Handle specific error types
  if (error.name === 'ValidationError') {
    statusCode = StatusCode.BAD_REQUEST;
    message = 'Validation Error';
  } else if (error.name === 'CastError') {
    statusCode = StatusCode.BAD_REQUEST;
    message = 'Invalid ID format';
  } else if (
    error.name === 'MongoServerError' &&
    'code' in error &&
    typeof (error as unknown as { code: unknown }).code === 'number' &&
    (error as unknown as { code: number }).code === 11000
  ) {
    statusCode = StatusCode.CONFLICT;
    message = 'Duplicate field value';
  } else if (error.name === 'JsonWebTokenError') {
    statusCode = StatusCode.UNAUTHORIZED;
    message = 'Invalid token';
  } else if (error.name === 'TokenExpiredError') {
    statusCode = StatusCode.UNAUTHORIZED;
    message = 'Token expired';
  }

  // Log error with custom format
  logger.logError({
    url: req.originalUrl,
    method: req.method,
    status: statusCode,
    message: message,
    stack: error.stack,
  });

  if (
    process.env.NODE_ENV === 'production' &&
    statusCode === StatusCode.INTERNAL_SERVER_ERROR
  ) {
    message = 'Something went wrong';
  }

  const response: ApiResponse = {
    success: -1,
    message,
    error: process.env.NODE_ENV === 'development' ? error.stack : undefined,
  };

  res.status(statusCode).json(response);
}

export function notFoundHandler(req: Request, res: Response): void {
  const message = `Route ${req.originalUrl} not found`;

  const response: ApiResponse = {
    success: -1,
    message,
  };

  res.status(StatusCode.NOT_FOUND).json(response);
}

export function asyncHandler<T extends unknown[], R>(
  fn: (...args: T) => Promise<R>
): (...args: T) => Promise<R | void> {
  return async (...args: T): Promise<R | void> => {
    try {
      return await fn(...args);
    } catch (error) {
      const next = args[args.length - 1] as NextFunction;
      next(error);
    }
  };
}
