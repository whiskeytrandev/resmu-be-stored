import { NextFunction, Request, Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { logger } from '../utils/logger';
import { AuthenticatedRequest } from './auth';
import { AppError } from './error-handler';

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
  keyGenerator?: (req: Request) => string;
  message?: string;
}

export interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

class AdvancedRateLimit {
  private store: RateLimitStore = {};
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Cleanup expired entries every minute
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 60000);
  }

  private cleanup(): void {
    const now = Date.now();
    Object.keys(this.store).forEach(key => {
      if (this.store[key].resetTime < now) {
        delete this.store[key];
      }
    });
  }

  private getKey(
    req: Request,
    keyGenerator?: (req: Request) => string
  ): string {
    if (keyGenerator) {
      return keyGenerator(req);
    }

    // Default key: IP + User ID (if authenticated)
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const userId =
      (req as AuthenticatedRequest).user?._id?.toString() || 'anonymous';
    return `${ip}:${userId}`;
  }

  private getWindowStart(windowMs: number): number {
    return Math.floor(Date.now() / windowMs) * windowMs;
  }

  create(config: RateLimitConfig) {
    return (req: Request, res: Response, next: NextFunction): void => {
      try {
        const key = this.getKey(req, config.keyGenerator);
        const windowStart = this.getWindowStart(config.windowMs);
        const resetTime = windowStart + config.windowMs;

        // Initialize or get existing entry
        if (!this.store[key] || this.store[key].resetTime < Date.now()) {
          this.store[key] = {
            count: 0,
            resetTime,
          };
        }

        // Increment counter
        this.store[key].count++;

        // Check if limit exceeded
        if (this.store[key].count > config.maxRequests) {
          const remainingTime = Math.ceil((resetTime - Date.now()) / 1000);

          logger.warn('Rate limit exceeded', {
            key,
            count: this.store[key].count,
            maxRequests: config.maxRequests,
            windowMs: config.windowMs,
            remainingTime,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            path: req.path,
            method: req.method,
          });

          const message =
            config.message ||
            `Too many requests. Try again in ${remainingTime} seconds.`;

          throw new AppError(message, StatusCode.TOO_MANY_REQUESTS);
        }

        // Add rate limit headers
        res.set({
          'X-RateLimit-Limit': config.maxRequests.toString(),
          'X-RateLimit-Remaining': Math.max(
            0,
            config.maxRequests - this.store[key].count
          ).toString(),
          'X-RateLimit-Reset': new Date(resetTime).toISOString(),
        });

        next();
      } catch (error) {
        next(error);
      }
    };
  }

  // Cleanup on process exit
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
  }
}

// Create singleton instance
const advancedRateLimit = new AdvancedRateLimit();

// Predefined rate limit configurations
const rateLimitConfigs = {
  // General API rate limiting
  general: {
    windowMs: 1 * 60 * 1000, // 1 minute
    maxRequests: 100,
    message: 'Too many requests from this IP, please try again later.',
  },
};

// Export middleware function
export const generalRateLimit = advancedRateLimit.create(
  rateLimitConfigs.general
);

// Export the instance for creating custom rate limits
export { advancedRateLimit };
