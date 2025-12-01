import { NextFunction, Request, Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { logger } from '../utils/logger';
import { AppError } from './error-handler';

export interface PathnameSecurityConfig {
  blockShellCommands?: boolean;
  blockPathTraversal?: boolean;
  blockSensitivePaths?: boolean;
  blockSystemPaths?: boolean;
  maxPathLength?: number;
  allowedPathPatterns?: RegExp[];
  blockedPathPatterns?: RegExp[];
}

class PathnameSecurityMiddleware {
  private readonly defaultConfig: PathnameSecurityConfig = {
    blockShellCommands: true,
    blockPathTraversal: true,
    blockSensitivePaths: true,
    blockSystemPaths: true,
    maxPathLength: 1000,
    allowedPathPatterns: [],
    blockedPathPatterns: [],
  };

  /**
   * Check for shell command injection in pathname
   */
  private checkShellCommands(pathname: string): void {
    const shellPatterns = [
      /[;&|`$(){}[\]\\]/g, // Shell metacharacters
      /(?:&&|\|\||;|&|\|)\s*(?:ls|cat|pwd|whoami|id|uname|ps|netstat|wget|curl|nc|telnet|ssh|ftp)/gi,
      /`[^`]*`/g, // Backtick execution
      /\$\([^)]*\)/g, // Subshell execution
    ];

    for (const pattern of shellPatterns) {
      if (pattern.test(pathname)) {
        logger.warn('Shell command injection detected in pathname', {
          pathname,
          pattern: pattern.toString(),
        });
        throw new AppError(
          'Potentially malicious pathname detected',
          StatusCode.BAD_REQUEST
        );
      }
    }
  }

  /**
   * Check for path traversal attacks
   */
  private checkPathTraversal(pathname: string): void {
    const traversalPatterns = [
      /(?:\.\.\/|\.\.\\|%2e%2e%2f|%2e%2e%5c|\.\.%2f|\.\.%5c)/gi,
      /(?:%252e%252e%252f|%252e%252e%2525c)/gi, // Double encoded
      /(?:%c0%af|%c1%9c)/gi, // UTF-8 encoded
    ];

    for (const pattern of traversalPatterns) {
      if (pattern.test(pathname)) {
        logger.warn('Path traversal detected in pathname', {
          pathname,
          pattern: pattern.toString(),
        });
        throw new AppError(
          'Path traversal attack detected',
          StatusCode.BAD_REQUEST
        );
      }
    }
  }

  /**
   * Check for sensitive path access
   */
  private checkSensitivePaths(pathname: string): void {
    const sensitivePatterns = [
      // System files
      /\b(?:passwd|shadow|group|hosts|fstab|mount|crontab|sudoers)\b/gi,
      // Configuration files
      /\b(?:nginx\.conf|apache2\.conf|sshd_config|my\.cnf|mongodb\.conf)\b/gi,
      // Log files
      /\b(?:auth\.log|syslog|access\.log|error\.log)\b/gi,
      // Process information
      /\b(?:version|cpuinfo|meminfo|mounts|arp)\b/gi,
      // Application files
      /\b(?:package\.json|\.env|config\.js|database\.js|server\.js)\b/gi,
      // SSH keys
      /\b(?:id_rsa|id_dsa|authorized_keys|known_hosts)\b/gi,
      // User files
      /\b(?:\.bashrc|\.profile|\.ssh\/|\.aws\/|\.docker\/)\b/gi,
    ];

    for (const pattern of sensitivePatterns) {
      if (pattern.test(pathname)) {
        logger.warn('Sensitive path access detected in pathname', {
          pathname,
          pattern: pattern.toString(),
        });
        throw new AppError(
          'Sensitive path access attempt detected',
          StatusCode.BAD_REQUEST
        );
      }
    }
  }

  /**
   * Check for system path access
   */
  private checkSystemPaths(pathname: string): void {
    const systemPatterns = [
      // System directories
      /(?:^|\s)(?:\/etc\/|\/proc\/|\/sys\/|\/dev\/|\/var\/|\/usr\/|\/bin\/|\/sbin\/|\/opt\/|\/home\/|\/root\/)/gi,
      // Windows system paths
      /(?:^|\s)(?:C:\\|D:\\|E:\\)/gi,
      /(?:^|\s)(?:windows\\|system32\\|program files\\)/gi,
    ];

    for (const pattern of systemPatterns) {
      if (pattern.test(pathname)) {
        logger.warn('System path access detected in pathname', {
          pathname,
          pattern: pattern.toString(),
        });
        throw new AppError(
          'System path access attempt detected',
          StatusCode.BAD_REQUEST
        );
      }
    }
  }

  /**
   * Check path length
   */
  private checkPathLength(pathname: string, maxLength: number): void {
    if (pathname.length > maxLength) {
      logger.warn('Pathname too long', {
        pathname: pathname.substring(0, 100),
        length: pathname.length,
        maxLength,
      });
      throw new AppError(
        `Pathname too long. Maximum length is ${maxLength} characters.`,
        StatusCode.BAD_REQUEST
      );
    }
  }

  /**
   * Check allowed patterns
   */
  private checkAllowedPatterns(
    pathname: string,
    allowedPatterns: RegExp[]
  ): void {
    if (allowedPatterns.length > 0) {
      const isAllowed = allowedPatterns.some(pattern => pattern.test(pathname));
      if (!isAllowed) {
        logger.warn('Pathname not in allowed patterns', {
          pathname,
          allowedPatterns: allowedPatterns.map(p => p.toString()),
        });
        throw new AppError('Pathname not allowed', StatusCode.BAD_REQUEST);
      }
    }
  }

  /**
   * Check blocked patterns
   */
  private checkBlockedPatterns(
    pathname: string,
    blockedPatterns: RegExp[]
  ): void {
    for (const pattern of blockedPatterns) {
      if (pattern.test(pathname)) {
        logger.warn('Blocked pattern detected in pathname', {
          pathname,
          pattern: pattern.toString(),
        });
        throw new AppError(
          'Blocked pattern detected in pathname',
          StatusCode.BAD_REQUEST
        );
      }
    }
  }

  /**
   * Sanitize pathname
   */
  private sanitizePathname(pathname: string): string {
    // Remove null bytes
    let sanitized = pathname.replace(/\0/g, '');

    // Decode URL encoding
    try {
      sanitized = decodeURIComponent(sanitized);
    } catch (error) {
      // If decoding fails, use original
      sanitized = pathname;
    }

    // Remove double encoding
    try {
      sanitized = decodeURIComponent(sanitized);
    } catch (error) {
      // If double decoding fails, use single decoded
    }

    return sanitized;
  }

  /**
   * Create pathname security middleware
   */
  create(config: PathnameSecurityConfig = {}) {
    const finalConfig = { ...this.defaultConfig, ...config };

    return (req: Request, res: Response, next: NextFunction): void => {
      try {
        const originalPathname = req.path;

        // Skip pathname security for safe endpoints
        const safePaths = [
          '/api-docs',
          '/api-docs.json',
          '/health',
          '/',
          '/robots.txt',
          '/uploads',
        ];

        if (safePaths.some(path => originalPathname.startsWith(path))) {
          next();
          return;
        }

        const sanitizedPathname = this.sanitizePathname(originalPathname);

        // Check path length
        this.checkPathLength(
          sanitizedPathname,
          finalConfig.maxPathLength || 1000
        );

        // Check allowed patterns
        if (finalConfig.allowedPathPatterns) {
          this.checkAllowedPatterns(
            sanitizedPathname,
            finalConfig.allowedPathPatterns
          );
        }

        // Check blocked patterns
        if (finalConfig.blockedPathPatterns) {
          this.checkBlockedPatterns(
            sanitizedPathname,
            finalConfig.blockedPathPatterns
          );
        }

        // Check shell commands
        if (finalConfig.blockShellCommands) {
          this.checkShellCommands(sanitizedPathname);
        }

        // Check path traversal
        if (finalConfig.blockPathTraversal) {
          this.checkPathTraversal(sanitizedPathname);
        }

        // Check sensitive paths
        if (finalConfig.blockSensitivePaths) {
          this.checkSensitivePaths(sanitizedPathname);
        }

        // Check system paths
        if (finalConfig.blockSystemPaths) {
          this.checkSystemPaths(sanitizedPathname);
        }

        // Note: req.path is read-only, so we can't modify it directly
        // The sanitization is applied during validation only

        next();
      } catch (error) {
        if (error instanceof AppError) {
          next(error);
        } else {
          logger.error('Pathname security middleware error', {
            error: (error as Error).message,
            stack: (error as Error).stack,
            pathname: req.path,
          });
          next(
            new AppError(
              'Pathname security check failed',
              StatusCode.INTERNAL_SERVER_ERROR
            )
          );
        }
      }
    };
  }

  // Predefined configurations
  static readonly configs = {
    // Maximum security for production
    production: {
      blockShellCommands: true,
      blockPathTraversal: true,
      blockSensitivePaths: true,
      blockSystemPaths: true,
      maxPathLength: 500,
      blockedPathPatterns: [
        /(?:rm\s+-rf|del\s+\/s|format\s+c:)/gi,
        /(?:shutdown|reboot|halt|poweroff)/gi,
        /(?:useradd|userdel|groupadd|groupdel)/gi,
        /(?:iptables|ufw|firewall-cmd)/gi,
      ],
    },

    // Moderate security for staging
    staging: {
      blockShellCommands: true,
      blockPathTraversal: true,
      blockSensitivePaths: true,
      blockSystemPaths: true,
      maxPathLength: 1000,
    },

    // Relaxed security for development
    development: {
      blockShellCommands: true,
      blockPathTraversal: true,
      blockSensitivePaths: false,
      blockSystemPaths: false,
      maxPathLength: 2000,
    },

    // API-specific security
    api: {
      blockShellCommands: true,
      blockPathTraversal: true,
      blockSensitivePaths: true,
      blockSystemPaths: true,
      maxPathLength: 1000,
      allowedPathPatterns: [
        /^\/api\/v\d+\/[a-zA-Z0-9_-]+$/,
        /^\/api\/v\d+\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+$/,
      ],
    },
  };
}

// Create singleton instance
const pathnameSecurityMiddleware = new PathnameSecurityMiddleware();

// Export middleware function
export const productionPathnameSecurity = pathnameSecurityMiddleware.create(
  PathnameSecurityMiddleware.configs.production
);

// Export the class for custom configurations
export default PathnameSecurityMiddleware;
