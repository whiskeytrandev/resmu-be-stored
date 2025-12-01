import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';

import { StatusCode } from '../enums/status-code';
import { AppError } from './error-handler';

/**
 * Zod validation middleware
 * Validates request body, params, and query using Zod schemas
 */
export function validateZod<T extends ZodSchema>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const validationResult = schema.safeParse({
        body: req.body,
        params: req.params,
        query: req.query,
      });

      if (!validationResult.success) {
        const errorMessages = validationResult.error.issues.map(error => {
          const path = error.path.slice(1).join('.'); // Remove the first element (body/params/query)
          return `${path}: ${error.message}`;
        });

        throw new AppError(
          `Validation failed: ${errorMessages.join(', ')}`,
          StatusCode.BAD_REQUEST
        );
      }

      // Update request with validated and transformed data
      const data = validationResult.data as Record<string, unknown>;
      if (data.body) {
        req.body = data.body;
      }
      if (data.params) {
        req.params = data.params as Record<string, string>;
      }
      if (data.query) {
        req.query = data.query as Record<string, string | string[]>;
      }
      next();
    } catch (error) {
      if (error instanceof AppError) {
        next(error);
      } else {
        next(new AppError((error as Error).message, StatusCode.BAD_REQUEST));
      }
    }
  };
}
