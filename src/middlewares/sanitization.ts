import { NextFunction, Request, Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { logger } from '../utils/logger';
import { AppError } from './error-handler';

export interface SanitizationOptions {
  removeHtmlTags?: boolean;
  escapeHtml?: boolean;
  trimWhitespace?: boolean;
  removeNullBytes?: boolean;
  maxLength?: number;
  allowedTags?: string[];
  blockedPatterns?: RegExp[];
  // Server/VPS Attack Prevention
  blockServerCommands?: boolean;
  blockSystemPaths?: boolean;
  blockNetworkCommands?: boolean;
  blockFileSystemCommands?: boolean;
  blockProcessCommands?: boolean;
  blockDatabaseCommands?: boolean;
  blockShellCommands?: boolean;
  customBlockedPatterns?: RegExp[];
}

class SanitizationMiddleware {
  private readonly defaultOptions: SanitizationOptions = {
    removeHtmlTags: true,
    escapeHtml: true,
    trimWhitespace: true,
    removeNullBytes: true,
    maxLength: 10000,
    allowedTags: [],
    blockedPatterns: [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi,
      /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
      /<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi,
      /<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi,
      /<link\b[^<]*(?:(?!<\/link>)<[^<]*)*<\/link>/gi,
      /<meta\b[^<]*(?:(?!<\/meta>)<[^<]*)*<\/meta>/gi,
      /<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi,
      /<form\b[^<]*(?:(?!<\/form>)<[^<]*)*<\/form>/gi,
      /<input\b[^<]*(?:(?!<\/input>)<[^<]*)*<\/input>/gi,
      /<button\b[^<]*(?:(?!<\/button>)<[^<]*)*<\/button>/gi,
      /<select\b[^<]*(?:(?!<\/select>)<[^<]*)*<\/select>/gi,
      /<textarea\b[^<]*(?:(?!<\/textarea>)<[^<]*)*<\/textarea>/gi,
    ],
    // Server/VPS Attack Prevention - All enabled by default
    blockServerCommands: true,
    blockSystemPaths: true,
    blockNetworkCommands: true,
    blockFileSystemCommands: true,
    blockProcessCommands: true,
    blockDatabaseCommands: true,
    blockShellCommands: true,
  };

  private sanitizeString(value: string, options: SanitizationOptions): string {
    if (typeof value !== 'string') {
      return value;
    }

    let sanitized = value;

    // Remove null bytes
    if (options.removeNullBytes) {
      sanitized = sanitized.replace(/\0/g, '');
    }

    // Trim whitespace
    if (options.trimWhitespace) {
      sanitized = sanitized.trim();
    }

    // Check for server/VPS attack patterns
    this.checkServerAttackPatterns(sanitized, options);

    // Check for blocked patterns
    if (options.blockedPatterns) {
      for (const pattern of options.blockedPatterns) {
        if (pattern.test(sanitized)) {
          logger.warn('Blocked pattern detected in input', {
            pattern: pattern.toString(),
            value: sanitized.substring(0, 100),
          });
          throw new AppError('Invalid input detected', StatusCode.BAD_REQUEST);
        }
      }
    }

    // Check custom blocked patterns
    if (options.customBlockedPatterns) {
      for (const pattern of options.customBlockedPatterns) {
        if (pattern.test(sanitized)) {
          logger.warn('Custom blocked pattern detected in input', {
            pattern: pattern.toString(),
            value: sanitized.substring(0, 100),
          });
          throw new AppError('Invalid input detected', StatusCode.BAD_REQUEST);
        }
      }
    }

    // Remove HTML tags
    if (options.removeHtmlTags) {
      if (options.allowedTags && options.allowedTags.length > 0) {
        // Remove all tags except allowed ones
        const allowedTagsRegex = options.allowedTags.join('|');
        sanitized = sanitized.replace(
          new RegExp(`<(?!\/?(?:${allowedTagsRegex})\\b)[^>]*>`, 'gi'),
          ''
        );
      } else {
        // Remove all HTML tags
        sanitized = sanitized.replace(/<[^>]*>/g, '');
      }
    }

    // Escape HTML entities
    if (options.escapeHtml) {
      sanitized = sanitized
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
    }

    // Check max length
    if (options.maxLength && sanitized.length > options.maxLength) {
      throw new AppError(
        `Input too long. Maximum length is ${options.maxLength} characters.`,
        StatusCode.BAD_REQUEST
      );
    }

    return sanitized;
  }

  /**
   * Check for server/VPS attack patterns
   */
  private checkServerAttackPatterns(
    value: string,
    options: SanitizationOptions
  ): void {
    const attackPatterns = this.getServerAttackPatterns(options);

    for (const pattern of attackPatterns) {
      if (pattern.regex.test(value)) {
        logger.warn('Server attack pattern detected', {
          pattern: pattern.name,
          regex: pattern.regex.toString(),
          value: value.substring(0, 100),
          severity: pattern.severity,
        });
        throw new AppError(
          `Potentially malicious input detected: ${pattern.name}`,
          StatusCode.BAD_REQUEST
        );
      }
    }
  }

  /**
   * Get server attack patterns based on configuration
   */
  private getServerAttackPatterns(options: SanitizationOptions): Array<{
    name: string;
    regex: RegExp;
    severity: 'high' | 'medium' | 'low';
  }> {
    const patterns: Array<{
      name: string;
      regex: RegExp;
      severity: 'high' | 'medium' | 'low';
    }> = [];

    // Shell Commands
    if (options.blockShellCommands) {
      patterns.push(
        {
          name: 'Shell Command Injection',
          regex: /[;&|`$(){}[\]\\]/g,
          severity: 'high',
        },
        {
          name: 'Command Chaining',
          regex:
            /(?:&&|\|\||;|&|\|)\s*(?:ls|cat|pwd|whoami|id|uname|ps|netstat|wget|curl|nc|telnet|ssh|ftp)/gi,
          severity: 'high',
        },
        {
          name: 'Backtick Command Execution',
          regex: /`[^`]*`/g,
          severity: 'high',
        },
        {
          name: 'Subshell Command',
          regex: /\$\([^)]*\)/g,
          severity: 'high',
        }
      );
    }

    // System Commands
    if (options.blockServerCommands) {
      patterns.push(
        {
          name: 'System Command Execution',
          regex:
            /\b(?:ls|cat|pwd|whoami|id|uname|ps|top|htop|df|du|free|uptime|date|cal|echo|printf|printf|sleep|kill|killall|pkill|pgrep|jobs|bg|fg|nohup|screen|tmux)\b/gi,
          severity: 'high',
        },
        {
          name: 'Process Management',
          regex:
            /\b(?:kill|killall|pkill|pgrep|jobs|bg|fg|nohup|screen|tmux|systemctl|service|init|rc)\b/gi,
          severity: 'high',
        },
        {
          name: 'System Information',
          regex:
            /\b(?:uname|hostname|whoami|id|groups|w|who|last|history|env|set|export|alias|which|whereis|locate|find|grep|awk|sed|cut|sort|uniq|wc|head|tail|less|more)\b/gi,
          severity: 'medium',
        }
      );
    }

    // File System Commands
    if (options.blockFileSystemCommands) {
      patterns.push(
        {
          name: 'File System Access',
          regex:
            /\b(?:ls|cat|head|tail|less|more|grep|awk|sed|cut|sort|uniq|wc|find|locate|which|whereis|file|stat|chmod|chown|chgrp|mkdir|rmdir|rm|cp|mv|ln|tar|zip|unzip|gzip|gunzip)\b/gi,
          severity: 'high',
        },
        {
          name: 'Directory Traversal',
          regex: /(?:\.\.\/|\.\.\\|%2e%2e%2f|%2e%2e%5c|\.\.%2f|\.\.%5c)/gi,
          severity: 'high',
        },
        {
          name: 'System Path Access',
          regex:
            /\b(?:\/etc\/|\/proc\/|\/sys\/|\/dev\/|\/var\/|\/usr\/|\/bin\/|\/sbin\/|\/opt\/|\/home\/|\/root\/)\b/gi,
          severity: 'high',
        },
        {
          name: 'Sensitive File Access',
          regex:
            /\b(?:passwd|shadow|group|hosts|fstab|mount|crontab|sudoers|ssh|authorized_keys|known_hosts|id_rsa|id_dsa|\.bashrc|\.profile|\.ssh\/|\.aws\/|\.docker\/)\b/gi,
          severity: 'high',
        }
      );
    }

    // Network Commands
    if (options.blockNetworkCommands) {
      patterns.push(
        {
          name: 'Network Commands',
          regex:
            /\b(?:ping|traceroute|nslookup|dig|host|netstat|ss|lsof|iptables|ufw|firewall|wget|curl|nc|netcat|telnet|ssh|scp|rsync|ftp|sftp|tftp|nmap|masscan|zmap|hping|tcpdump|wireshark|tcpflow|ngrep)\b/gi,
          severity: 'high',
        },
        {
          name: 'Network Port Scanning',
          regex:
            /\b(?:nmap|masscan|zmap|hping|nc|netcat)\s+(?:-p\s*)?(?:[0-9]+(?:-[0-9]+)?(?:,|$))+/gi,
          severity: 'high',
        },
        {
          name: 'Remote Connection',
          regex:
            /\b(?:ssh|scp|rsync|ftp|sftp|tftp|telnet|rsh|rlogin|rcp)\s+(?:[a-zA-Z0-9.-]+@)?[a-zA-Z0-9.-]+/gi,
          severity: 'high',
        }
      );
    }

    // Database Commands
    if (options.blockDatabaseCommands) {
      patterns.push(
        {
          name: 'SQL Injection',
          regex:
            /(?:union|select|insert|update|delete|drop|create|alter|grant|revoke|exec|execute|sp_|xp_|@@|0x[0-9a-f]+|char\(|ascii\(|substring\(|concat\(|load_file\(|into\s+outfile|into\s+dumpfile)/gi,
          severity: 'high',
        },
        {
          name: 'NoSQL Injection',
          regex:
            /(?:\$where|\$ne|\$gt|\$lt|\$gte|\$lte|\$in|\$nin|\$exists|\$regex|\$or|\$and|\$not|\$nor|\$all|\$elemMatch|\$size|\$type|\$mod|\$text|\$geoWithin|\$geoIntersects)/gi,
          severity: 'high',
        },
        {
          name: 'Database Commands',
          regex:
            /\b(?:mysql|psql|mongo|redis|sqlite|sqlcmd|mongoexport|mongoimport|mysqldump|pg_dump|redis-cli|sqlite3)\b/gi,
          severity: 'medium',
        }
      );
    }

    // Process Commands
    if (options.blockProcessCommands) {
      patterns.push(
        {
          name: 'Process Control',
          regex:
            /\b(?:kill|killall|pkill|pgrep|jobs|bg|fg|nohup|screen|tmux|systemctl|service|init|rc|supervisor|pm2|forever|nodemon)\b/gi,
          severity: 'high',
        },
        {
          name: 'Process Monitoring',
          regex:
            /\b(?:ps|top|htop|pstree|pgrep|pidof|lsof|fuser|strace|ltrace|gdb|valgrind|perf|iotop|nethogs)\b/gi,
          severity: 'medium',
        }
      );
    }

    // System Paths
    if (options.blockSystemPaths) {
      patterns.push(
        {
          name: 'System Directory Access',
          regex:
            /(?:^|\s)(?:\/etc\/|\/proc\/|\/sys\/|\/dev\/|\/var\/|\/usr\/|\/bin\/|\/sbin\/|\/opt\/|\/home\/|\/root\/)/gi,
          severity: 'high',
        },
        {
          name: 'Configuration File Access',
          regex:
            /(?:^|\s)(?:\/etc\/passwd|\/etc\/shadow|\/etc\/group|\/etc\/hosts|\/etc\/fstab|\/etc\/crontab|\/etc\/sudoers|\/etc\/ssh\/|\/etc\/nginx\/|\/etc\/apache2\/|\/etc\/httpd\/)/gi,
          severity: 'high',
        },
        {
          name: 'Log File Access',
          regex:
            /(?:^|\s)(?:\/var\/log\/|\/var\/www\/|\/var\/mail\/|\/var\/spool\/|\/var\/tmp\/|\/tmp\/|\/var\/cache\/)/gi,
          severity: 'medium',
        }
      );
    }

    // Additional dangerous patterns
    patterns.push(
      {
        name: 'Code Execution',
        regex:
          /(?:eval\(|exec\(|system\(|shell_exec\(|passthru\(|proc_open\(|popen\(|exec\(|system\(|`|$\(|subprocess|os\.system|os\.popen|subprocess\.call|subprocess\.run)/gi,
        severity: 'high',
      },
      {
        name: 'File Inclusion',
        regex:
          /(?:include\(|require\(|include_once\(|require_once\(|file_get_contents\(|file_put_contents\(|fopen\(|fwrite\(|fread\(|fclose\(|readfile\(|highlight_file\(|show_source\()/gi,
        severity: 'high',
      },
      {
        name: 'Environment Variable Access',
        regex:
          /(?:getenv\(|putenv\(|$_ENV|process\.env|os\.environ|ENV\[|%[A-Z_]+%)/gi,
        severity: 'medium',
      },
      {
        name: 'Network Socket',
        regex:
          /(?:socket\(|bind\(|listen\(|accept\(|connect\(|send\(|recv\(|socket_create\(|socket_bind\(|socket_listen\(|socket_accept\(|socket_connect\()/gi,
        severity: 'high',
      },
      {
        name: 'Cryptographic Functions',
        regex:
          /(?:md5\(|sha1\(|sha256\(|sha512\(|hash\(|crypt\(|openssl_|mcrypt_|password_hash\(|password_verify\(|hash_pbkdf2\()/gi,
        severity: 'medium',
      }
    );

    return patterns;
  }

  private sanitizeObject(obj: unknown, options: SanitizationOptions): unknown {
    if (obj === null || obj === undefined) {
      return obj;
    }

    if (typeof obj === 'string') {
      return this.sanitizeString(obj, options);
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.sanitizeObject(item, options));
    }

    if (typeof obj === 'object' && obj !== null) {
      const sanitized: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(obj)) {
        // Sanitize the key as well
        const sanitizedKey = this.sanitizeString(key, options);
        sanitized[sanitizedKey] = this.sanitizeObject(value, options);
      }
      return sanitized;
    }

    return obj;
  }

  create(options: SanitizationOptions = {}) {
    const config = { ...this.defaultOptions, ...options };

    return (req: Request, res: Response, next: NextFunction): void => {
      try {
        // Skip sanitization for safe endpoints
        const safePaths = [
          '/api-docs',
          '/api-docs.json',
          '/health',
          '/',
          '/robots.txt',
          '/uploads',
        ];

        if (safePaths.some(path => req.path.startsWith(path))) {
          next();
          return;
        }

        // Sanitize request body
        if (req.body && typeof req.body === 'object') {
          req.body = this.sanitizeObject(req.body, config);
        }

        // Sanitize query parameters
        if (req.query && typeof req.query === 'object') {
          req.query = this.sanitizeObject(
            req.query,
            config
          ) as typeof req.query;
        }

        // Sanitize URL parameters
        if (req.params && typeof req.params === 'object') {
          req.params = this.sanitizeObject(
            req.params,
            config
          ) as typeof req.params;
        }

        // Sanitize headers (be careful with this)
        const sensitiveHeaders = ['user-agent', 'referer', 'origin'];
        for (const header of sensitiveHeaders) {
          if (req.headers[header]) {
            req.headers[header] = this.sanitizeString(
              req.headers[header] as string,
              config
            );
          }
        }

        next();
      } catch (error) {
        if (error instanceof AppError) {
          next(error);
        } else {
          logger.error('Sanitization error', {
            error: (error as Error).message,
            stack: (error as Error).stack,
          });
          next(
            new AppError('Input sanitization failed', StatusCode.BAD_REQUEST)
          );
        }
      }
    };
  }

  // Predefined sanitization configurations
  static readonly configs = {
    // Strict sanitization for user input
    strict: {
      removeHtmlTags: true,
      escapeHtml: true,
      trimWhitespace: true,
      removeNullBytes: true,
      maxLength: 1000,
      allowedTags: [],
      // Server attack prevention - all enabled
      blockServerCommands: true,
      blockSystemPaths: true,
      blockNetworkCommands: true,
      blockFileSystemCommands: true,
      blockProcessCommands: true,
      blockDatabaseCommands: true,
      blockShellCommands: true,
    },

    // Moderate sanitization for content that might need some HTML
    moderate: {
      removeHtmlTags: true,
      escapeHtml: true,
      trimWhitespace: true,
      removeNullBytes: true,
      maxLength: 5000,
      allowedTags: ['p', 'br', 'strong', 'em', 'u'],
      // Server attack prevention - most enabled
      blockServerCommands: true,
      blockSystemPaths: true,
      blockNetworkCommands: true,
      blockFileSystemCommands: true,
      blockProcessCommands: true,
      blockDatabaseCommands: true,
      blockShellCommands: true,
    },

    // Light sanitization for trusted content
    light: {
      removeHtmlTags: false,
      escapeHtml: true,
      trimWhitespace: true,
      removeNullBytes: true,
      maxLength: 10000,
      allowedTags: ['p', 'br', 'strong', 'em', 'u', 'a', 'img'],
      // Server attack prevention - critical only
      blockServerCommands: true,
      blockSystemPaths: true,
      blockNetworkCommands: true,
      blockFileSystemCommands: true,
      blockProcessCommands: false,
      blockDatabaseCommands: true,
      blockShellCommands: true,
    },

    // No HTML allowed, only text
    textOnly: {
      removeHtmlTags: true,
      escapeHtml: true,
      trimWhitespace: true,
      removeNullBytes: true,
      maxLength: 2000,
      allowedTags: [],
      // Server attack prevention - all enabled
      blockServerCommands: true,
      blockSystemPaths: true,
      blockNetworkCommands: true,
      blockFileSystemCommands: true,
      blockProcessCommands: true,
      blockDatabaseCommands: true,
      blockShellCommands: true,
    },

    // Server-focused sanitization - maximum security
    serverSecurity: {
      removeHtmlTags: true,
      escapeHtml: true,
      trimWhitespace: true,
      removeNullBytes: true,
      maxLength: 1000,
      allowedTags: [],
      // All server attack prevention enabled
      blockServerCommands: true,
      blockSystemPaths: true,
      blockNetworkCommands: true,
      blockFileSystemCommands: true,
      blockProcessCommands: true,
      blockDatabaseCommands: true,
      blockShellCommands: true,
      // Additional custom patterns
      customBlockedPatterns: [
        /(?:rm\s+-rf|del\s+\/s|format\s+c:)/gi, // Dangerous file operations
        /(?:shutdown|reboot|halt|poweroff|init\s+0|init\s+6)/gi, // System shutdown
        /(?:useradd|userdel|groupadd|groupdel|passwd|chpasswd)/gi, // User management
        /(?:iptables|ufw|firewall-cmd|systemctl\s+stop|systemctl\s+disable)/gi, // System services
      ],
    },

    // Development mode - relaxed for testing
    development: {
      removeHtmlTags: true,
      escapeHtml: true,
      trimWhitespace: true,
      removeNullBytes: true,
      maxLength: 10000,
      allowedTags: [],
      // Server attack prevention - basic only
      blockServerCommands: false,
      blockSystemPaths: true,
      blockNetworkCommands: false,
      blockFileSystemCommands: true,
      blockProcessCommands: false,
      blockDatabaseCommands: true,
      blockShellCommands: true,
    },
  };
}

// Create singleton instance
const sanitizationMiddleware = new SanitizationMiddleware();

// Export middleware function
export const serverSecuritySanitization = sanitizationMiddleware.create(
  SanitizationMiddleware.configs.serverSecurity
);
