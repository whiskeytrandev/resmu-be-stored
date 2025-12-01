import { NextFunction, Request, Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { logger } from '../utils/logger';
import { AppError } from './error-handler';

export interface SecurityHeadersConfig {
  enableHSTS?: boolean;
  enableCSP?: boolean;
  enableXSSProtection?: boolean;
  enableContentTypeOptions?: boolean;
  enableFrameOptions?: boolean;
  enableReferrerPolicy?: boolean;
  enablePermissionsPolicy?: boolean;
  enableCrossOriginEmbedderPolicy?: boolean;
  enableCrossOriginOpenerPolicy?: boolean;
  enableCrossOriginResourcePolicy?: boolean;
  customHeaders?: Record<string, string>;
}

class SecurityHeadersMiddleware {
  private readonly defaultConfig: SecurityHeadersConfig = {
    enableHSTS: true,
    enableCSP: true,
    enableXSSProtection: true,
    enableContentTypeOptions: true,
    enableFrameOptions: true,
    enableReferrerPolicy: true,
    enablePermissionsPolicy: true,
    enableCrossOriginEmbedderPolicy: true,
    enableCrossOriginOpenerPolicy: true,
    enableCrossOriginResourcePolicy: true,
    customHeaders: {},
  };

  private generateCSP(): string {
    const isDevelopment = process.env.NODE_ENV === 'development';

    const connectSrc = isDevelopment
      ? "'self' http://localhost:* http://127.0.0.1:* ws://localhost:* ws://127.0.0.1:*"
      : "'self'";

    return [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'", // Adjust based on your needs
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      `connect-src ${connectSrc}`,
      "media-src 'self'",
      "object-src 'none'",
      "child-src 'self'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "base-uri 'self'",
      "manifest-src 'self'",
    ].join('; ');
  }

  private generatePermissionsPolicy(): string {
    return [
      'camera=()',
      'microphone=()',
      'geolocation=()',
      'payment=()',
      'usb=()',
      'magnetometer=()',
      'gyroscope=()',
      'accelerometer=()',
      'ambient-light-sensor=()',
      'autoplay=()',
      'battery=()',
      'bluetooth=()',
      'clipboard-read=()',
      'clipboard-write=()',
      'display-capture=()',
      'fullscreen=(self)',
      'gamepad=()',
      'hid=()',
      'idle-detection=()',
      'local-fonts=()',
      'midi=()',
      'nfc=()',
      'notifications=()',
      'persistent-storage=()',
      'picture-in-picture=()',
      'publickey-credentials-get=()',
      'screen-wake-lock=()',
      'serial=()',
      'speaker-selection=()',
      'storage-access=()',
      'sync-xhr=()',
      'trust-token-redemption=()',
      'unload=()',
      'usb=()',
      'vertical-scroll=()',
      'web-share=()',
      'xr-spatial-tracking=()',
    ].join(', ');
  }

  create(config: SecurityHeadersConfig = {}) {
    const finalConfig = { ...this.defaultConfig, ...config };

    return (req: Request, res: Response, next: NextFunction): void => {
      try {
        // Strict Transport Security (HSTS)
        if (finalConfig.enableHSTS && req.secure) {
          res.setHeader(
            'Strict-Transport-Security',
            'max-age=31536000; includeSubDomains; preload'
          );
        }

        // Content Security Policy (CSP)
        if (finalConfig.enableCSP) {
          res.setHeader('Content-Security-Policy', this.generateCSP());
        }

        // X-Content-Type-Options
        if (finalConfig.enableContentTypeOptions) {
          res.setHeader('X-Content-Type-Options', 'nosniff');
        }

        // X-Frame-Options
        if (finalConfig.enableFrameOptions) {
          res.setHeader('X-Frame-Options', 'DENY');
        }

        // X-XSS-Protection
        if (finalConfig.enableXSSProtection) {
          res.setHeader('X-XSS-Protection', '1; mode=block');
        }

        // Referrer Policy
        if (finalConfig.enableReferrerPolicy) {
          // Use more permissive policy for development
          const referrerPolicy =
            process.env.NODE_ENV === 'development'
              ? 'no-referrer-when-downgrade'
              : 'strict-origin-when-cross-origin';
          res.setHeader('Referrer-Policy', referrerPolicy);
        }

        // Permissions Policy
        if (finalConfig.enablePermissionsPolicy) {
          res.setHeader('Permissions-Policy', this.generatePermissionsPolicy());
        }

        // Cross-Origin Embedder Policy
        if (finalConfig.enableCrossOriginEmbedderPolicy) {
          res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
        }

        // Cross-Origin Opener Policy
        if (finalConfig.enableCrossOriginOpenerPolicy) {
          res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
        }

        // Cross-Origin Resource Policy
        if (finalConfig.enableCrossOriginResourcePolicy) {
          // Use more permissive policy for development
          const corPolicy =
            process.env.NODE_ENV === 'development'
              ? 'cross-origin'
              : 'same-origin';
          res.setHeader('Cross-Origin-Resource-Policy', corPolicy);
        }

        // Custom headers
        if (finalConfig.customHeaders) {
          Object.entries(finalConfig.customHeaders).forEach(([key, value]) => {
            res.setHeader(key, value);
          });
        }

        // Additional security headers
        res.setHeader('X-DNS-Prefetch-Control', 'off');
        res.setHeader('X-Download-Options', 'noopen');
        res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');

        // Remove server information
        res.removeHeader('X-Powered-By');
        res.removeHeader('Server');

        next();
      } catch (error) {
        logger.error('Security headers middleware error', {
          error: (error as Error).message,
          stack: (error as Error).stack,
        });
        next(
          new AppError(
            'Security headers configuration failed',
            StatusCode.INTERNAL_SERVER_ERROR
          )
        );
      }
    };
  }

  // Predefined configurations for different environments
  static readonly configs = {
    // Development configuration - more permissive
    development: {
      enableHSTS: false,
      enableCSP: true, // Enable CSP with permissive localhost settings
      enableXSSProtection: true,
      enableContentTypeOptions: true,
      enableFrameOptions: false, // Allow iframes in development
      enableReferrerPolicy: true,
      enablePermissionsPolicy: false,
      enableCrossOriginEmbedderPolicy: false,
      enableCrossOriginOpenerPolicy: false,
      enableCrossOriginResourcePolicy: false,
    },

    // Staging configuration - moderate security
    staging: {
      enableHSTS: true,
      enableCSP: true,
      enableXSSProtection: true,
      enableContentTypeOptions: true,
      enableFrameOptions: true,
      enableReferrerPolicy: true,
      enablePermissionsPolicy: true,
      enableCrossOriginEmbedderPolicy: false,
      enableCrossOriginOpenerPolicy: false,
      enableCrossOriginResourcePolicy: false,
    },

    // Production configuration - maximum security
    production: {
      enableHSTS: true,
      enableCSP: true,
      enableXSSProtection: true,
      enableContentTypeOptions: true,
      enableFrameOptions: true,
      enableReferrerPolicy: true,
      enablePermissionsPolicy: true,
      enableCrossOriginEmbedderPolicy: true,
      enableCrossOriginOpenerPolicy: true,
      enableCrossOriginResourcePolicy: true,
    },

    // API-only configuration - minimal headers for API endpoints
    api: {
      enableHSTS: true,
      enableCSP: false,
      enableXSSProtection: true,
      enableContentTypeOptions: true,
      enableFrameOptions: true,
      enableReferrerPolicy: true,
      enablePermissionsPolicy: false,
      enableCrossOriginEmbedderPolicy: false,
      enableCrossOriginOpenerPolicy: false,
      enableCrossOriginResourcePolicy: false,
    },
  };
}

// Create singleton instance
const securityHeadersMiddleware = new SecurityHeadersMiddleware();

// Export predefined middleware functions
export const developmentSecurityHeaders = securityHeadersMiddleware.create(
  SecurityHeadersMiddleware.configs.development
);
export const productionSecurityHeaders = securityHeadersMiddleware.create(
  SecurityHeadersMiddleware.configs.production
);
