import { NextFunction, Response } from 'express';

import { CustomRequest } from '../types';
import { logger } from '../utils/logger';

/**
 * Request logging middleware
 */
export function requestLogger(
  req: CustomRequest,
  res: Response,
  next: NextFunction
): void {
  req.startTime = Date.now();

  const { method, originalUrl, ip, headers } = req;
  const userAgent = headers['user-agent'] || 'Unknown';

  logger.info('Incoming request', {
    method,
    url: originalUrl,
    ip,
    userAgent: userAgent.substring(0, 100), // Limit user agent length
  });

  // Log response when it finishes
  res.on('finish', () => {
    const duration = Date.now() - (req.startTime || Date.now());
    const { statusCode } = res;

    logger.info('Request completed', {
      method,
      url: originalUrl,
      statusCode,
      duration: `${duration}ms`,
      ip,
    });
  });

  next();
}
