import { NextFunction, Request, Response } from 'express';

import { logger } from '../utils/logger';
import { AuthenticatedRequest } from './auth';

export interface AuditLogConfig {
  logSuccessfulRequests?: boolean;
  logFailedRequests?: boolean;
  logSensitiveOperations?: boolean;
  logAuthenticationEvents?: boolean;
  logAuthorizationEvents?: boolean;
  logDataAccess?: boolean;
  logSystemEvents?: boolean;
  excludePaths?: string[];
  includeRequestBody?: boolean;
  includeResponseBody?: boolean;
  maxBodyLength?: number;
  sensitiveFields?: string[];
}

export interface AuditLogEntry {
  timestamp?: number;
  eventType:
    | 'request'
    | 'authentication'
    | 'authorization'
    | 'data_access'
    | 'system'
    | 'security';
  level: 'info' | 'warn' | 'error';
  userId?: string;
  sessionId?: string;
  ip: string;
  userAgent: string;
  method: string;
  path: string;
  query?: Record<string, unknown>;
  body?: unknown;
  response?: {
    statusCode: number;
    body?: unknown;
  };
  duration?: number;
  error?: {
    message: string;
    stack?: string;
  };
  metadata?: Record<string, unknown>;
}

class AuditLoggerMiddleware {
  private readonly defaultConfig: AuditLogConfig = {
    logSuccessfulRequests: true,
    logFailedRequests: true,
    logSensitiveOperations: true,
    logAuthenticationEvents: true,
    logAuthorizationEvents: true,
    logDataAccess: true,
    logSystemEvents: true,
    excludePaths: ['/health', '/metrics', '/favicon.ico'],
    includeRequestBody: false,
    includeResponseBody: false,
    maxBodyLength: 1000,
    sensitiveFields: ['password', 'token', 'secret', 'key', 'authorization'],
  };

  private isSensitivePath(path: string): boolean {
    const sensitivePaths = [
      '/auth/login',
      '/auth/register',
      '/auth/logout',
      '/auth/refresh',
      '/auth/reset-password',
      '/auth/verify-email',
      '/admin',
      '/users',
      '/profile',
    ];
    return sensitivePaths.some(sensitivePath => path.includes(sensitivePath));
  }

  private isSensitiveOperation(method: string, path: string): boolean {
    const sensitiveMethods = ['POST', 'PUT', 'PATCH', 'DELETE'];
    const sensitivePaths = ['/auth', '/admin', '/users', '/profile'];

    return (
      sensitiveMethods.includes(method) &&
      sensitivePaths.some(sensitivePath => path.includes(sensitivePath))
    );
  }

  private sanitizeData(data: unknown, sensitiveFields: string[]): unknown {
    if (!data || typeof data !== 'object') {
      return data;
    }

    if (Array.isArray(data)) {
      return data.map(item => this.sanitizeData(item, sensitiveFields));
    }

    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(data)) {
      const lowerKey = key;
      const isSensitive = sensitiveFields.some(field =>
        lowerKey.includes(field)
      );

      if (isSensitive) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null) {
        sanitized[key] = this.sanitizeData(value, sensitiveFields);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  private truncateData(data: unknown, maxLength: number): unknown {
    if (typeof data === 'string' && data.length > maxLength) {
      return data.substring(0, maxLength) + '...';
    }
    return data;
  }

  private createAuditEntry(
    req: Request,
    res: Response,
    config: AuditLogConfig,
    startTime: number,
    error?: Error
  ): AuditLogEntry {
    const duration = Date.now() - startTime;
    const userId = (req as AuthenticatedRequest).user?._id?.toString();
    const sessionId = req.headers['x-session-id'] as string;

    let eventType: AuditLogEntry['eventType'] = 'request';
    let level: AuditLogEntry['level'] = 'info';

    // Determine event type and level
    if (req.path.includes('/auth')) {
      eventType = 'authentication';
    } else if (this.isSensitiveOperation(req.method, req.path)) {
      eventType = 'data_access';
    } else if (res.statusCode >= 400) {
      level = 'error';
    } else if (res.statusCode >= 300) {
      level = 'warn';
    }

    if (error) {
      level = 'error';
      eventType = 'security';
    }

    const entry: AuditLogEntry = {
      eventType,
      level,
      userId,
      sessionId,
      ip: req.ip || req.connection.remoteAddress || 'unknown',
      userAgent: req.get('User-Agent') || 'unknown',
      method: req.method,
      path: req.path,
      query: req.query,
      response: {
        statusCode: res.statusCode,
      },
      duration,
    };

    // Add request body if configured
    if (config.includeRequestBody && req.body) {
      let body = req.body;
      body = this.sanitizeData(body, config.sensitiveFields || []);
      body = this.truncateData(body, config.maxBodyLength || 1000);
      entry.body = body;
    }

    // Add response body if configured
    if (config.includeResponseBody && res.locals.responseBody) {
      let responseBody = res.locals.responseBody;
      responseBody = this.sanitizeData(
        responseBody,
        config.sensitiveFields || []
      );
      responseBody = this.truncateData(
        responseBody,
        config.maxBodyLength || 1000
      );
      entry.response!.body = responseBody;
    }

    // Add error information
    if (error) {
      entry.error = {
        message: error.message,
        stack: error.stack,
      };
    }

    // Add metadata
    entry.metadata = {
      isSensitivePath: this.isSensitivePath(req.path),
      isSensitiveOperation: this.isSensitiveOperation(req.method, req.path),
      requestId: req.headers['x-request-id'],
      correlationId: req.headers['x-correlation-id'],
    };

    return entry;
  }

  create(config: AuditLogConfig = {}) {
    const finalConfig = { ...this.defaultConfig, ...config };

    return (req: Request, res: Response, next: NextFunction): void => {
      const startTime = Date.now();
      const originalSend = res.send;

      // Skip logging for excluded paths
      if (finalConfig.excludePaths?.includes(req.path)) {
        return next();
      }

      // Capture response body if needed
      if (finalConfig.includeResponseBody) {
        res.send = function (body: unknown) {
          res.locals.responseBody = body;
          return originalSend.call(this, body);
        };
      }

      // Log the request
      const shouldLog =
        (finalConfig.logSuccessfulRequests && res.statusCode < 400) ||
        (finalConfig.logFailedRequests && res.statusCode >= 400) ||
        (finalConfig.logSensitiveOperations &&
          this.isSensitiveOperation(req.method, req.path));

      if (shouldLog) {
        const auditEntry = this.createAuditEntry(
          req,
          res,
          finalConfig,
          startTime
        );

        // Log based on level
        switch (auditEntry.level) {
          case 'error':
            logger.error('Audit log entry', auditEntry);
            break;
          case 'warn':
            logger.warn('Audit log entry', auditEntry);
            break;
          default:
            logger.info('Audit log entry', auditEntry);
        }
      }

      next();
    };
  }

  // Log specific security events
  logSecurityEvent(
    eventType:
      | 'authentication'
      | 'authorization'
      | 'data_access'
      | 'system'
      | 'security',
    level: 'info' | 'warn' | 'error',
    details: {
      userId?: string;
      ip?: string;
      userAgent?: string;
      path?: string;
      method?: string;
      message: string;
      metadata?: Record<string, unknown>;
    }
  ): void {
    const auditEntry: AuditLogEntry = {
      eventType,
      level,
      userId: details.userId,
      ip: details.ip || 'unknown',
      userAgent: details.userAgent || 'unknown',
      method: details.method || 'SYSTEM',
      path: details.path || '/',
      metadata: {
        ...details.metadata,
        message: details.message,
      },
    };

    switch (level) {
      case 'error':
        logger.error('Security audit event', auditEntry);
        break;
      case 'warn':
        logger.warn('Security audit event', auditEntry);
        break;
      default:
        logger.info('Security audit event', auditEntry);
    }
  }

  // Predefined configurations
  static readonly configs = {
    // Development - log everything
    development: {
      logSuccessfulRequests: true,
      logFailedRequests: true,
      logSensitiveOperations: true,
      logAuthenticationEvents: true,
      logAuthorizationEvents: true,
      logDataAccess: true,
      logSystemEvents: true,
      includeRequestBody: true,
      includeResponseBody: true,
      maxBodyLength: 2000,
    },

    // Production - log only important events
    production: {
      logSuccessfulRequests: false,
      logFailedRequests: true,
      logSensitiveOperations: true,
      logAuthenticationEvents: true,
      logAuthorizationEvents: true,
      logDataAccess: true,
      logSystemEvents: true,
      includeRequestBody: false,
      includeResponseBody: false,
      maxBodyLength: 500,
    },

    // Security-focused - log all security events
    security: {
      logSuccessfulRequests: false,
      logFailedRequests: true,
      logSensitiveOperations: true,
      logAuthenticationEvents: true,
      logAuthorizationEvents: true,
      logDataAccess: true,
      logSystemEvents: true,
      includeRequestBody: true,
      includeResponseBody: false,
      maxBodyLength: 1000,
    },
  };
}

// Create singleton instance
const auditLoggerMiddleware = new AuditLoggerMiddleware();

// Export middleware function
export const productionAuditLogger = auditLoggerMiddleware.create(
  AuditLoggerMiddleware.configs.production
);
