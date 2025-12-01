import { config } from './index';

export interface SecurityConfig {
  // Rate Limiting
  rateLimit: {
    general: {
      windowMs: number;
      maxRequests: number;
    };
    auth: {
      windowMs: number;
      maxRequests: number;
    };
    sensitive: {
      windowMs: number;
      maxRequests: number;
    };
  };

  // Security Headers
  securityHeaders: {
    enableHSTS: boolean;
    enableCSP: boolean;
    enableXSSProtection: boolean;
    enableContentTypeOptions: boolean;
    enableFrameOptions: boolean;
    enableReferrerPolicy: boolean;
    enablePermissionsPolicy: boolean;
  };

  // Sanitization
  sanitization: {
    removeHtmlTags: boolean;
    escapeHtml: boolean;
    trimWhitespace: boolean;
    removeNullBytes: boolean;
    maxLength: number;
    allowedTags: string[];
  };

  // Audit Logging
  auditLogging: {
    logSuccessfulRequests: boolean;
    logFailedRequests: boolean;
    logSensitiveOperations: boolean;
    logAuthenticationEvents: boolean;
    logAuthorizationEvents: boolean;
    logDataAccess: boolean;
    includeRequestBody: boolean;
    includeResponseBody: boolean;
    maxBodyLength: number;
  };

  // API Key Authentication
  apiKeyAuth: {
    requireApiKey: boolean;
    validateIP: boolean;
    validateOrigin: boolean;
    logUsage: boolean;
    rateLimitPerKey: boolean;
  };

  // Password Security
  passwordSecurity: {
    minLength: number;
    requireUppercase: boolean;
    requireLowercase: boolean;
    requireNumbers: boolean;
    requireSpecialChars: boolean;
    maxAge: number; // days
    historyCount: number; // prevent reuse of last N passwords
  };

  // Session Security
  sessionSecurity: {
    maxAge: number; // milliseconds
    secure: boolean;
    httpOnly: boolean;
    sameSite: 'strict' | 'lax' | 'none';
    rolling: boolean;
  };

  // JWT Security
  jwtSecurity: {
    accessTokenExpiry: string;
    refreshTokenExpiry: string;
    issuer: string;
    audience: string;
    algorithm: string;
  };

  // Brute Force Protection
  bruteForceProtection: {
    maxAttempts: number;
    lockoutDuration: number; // milliseconds
    resetAttemptsAfter: number; // milliseconds
  };

  // File Upload Security
  fileUploadSecurity: {
    maxFileSize: number; // bytes
    allowedMimeTypes: string[];
    allowedExtensions: string[];
    scanForMalware: boolean;
    quarantineSuspiciousFiles: boolean;
  };

  // Database Security
  databaseSecurity: {
    encryptSensitiveFields: boolean;
    auditDatabaseChanges: boolean;
    backupEncryption: boolean;
    connectionEncryption: boolean;
  };
}

export const securityConfig: SecurityConfig = {
  // Rate Limiting
  rateLimit: {
    general: {
      windowMs: parseInt(process.env.RATE_LIMIT_GENERAL_WINDOW_MS || '900000'), // 15 minutes
      maxRequests: parseInt(
        process.env.RATE_LIMIT_GENERAL_MAX_REQUESTS || '100'
      ),
    },
    auth: {
      windowMs: parseInt(process.env.RATE_LIMIT_AUTH_WINDOW_MS || '900000'), // 15 minutes
      maxRequests: parseInt(process.env.RATE_LIMIT_AUTH_MAX_REQUESTS || '5'),
    },
    sensitive: {
      windowMs: parseInt(
        process.env.RATE_LIMIT_SENSITIVE_WINDOW_MS || '3600000'
      ), // 1 hour
      maxRequests: parseInt(
        process.env.RATE_LIMIT_SENSITIVE_MAX_REQUESTS || '10'
      ),
    },
  },

  // Security Headers
  securityHeaders: {
    enableHSTS: process.env.ENABLE_HSTS === 'true',
    enableCSP: process.env.ENABLE_CSP === 'true',
    enableXSSProtection: process.env.ENABLE_XSS_PROTECTION !== 'false',
    enableContentTypeOptions:
      process.env.ENABLE_CONTENT_TYPE_OPTIONS !== 'false',
    enableFrameOptions: process.env.ENABLE_FRAME_OPTIONS !== 'false',
    enableReferrerPolicy: process.env.ENABLE_REFERRER_POLICY !== 'false',
    enablePermissionsPolicy: process.env.ENABLE_PERMISSIONS_POLICY === 'true',
  },

  // Sanitization
  sanitization: {
    removeHtmlTags: process.env.SANITIZATION_REMOVE_HTML_TAGS !== 'false',
    escapeHtml: process.env.SANITIZATION_ESCAPE_HTML !== 'false',
    trimWhitespace: process.env.SANITIZATION_TRIM_WHITESPACE !== 'false',
    removeNullBytes: process.env.SANITIZATION_REMOVE_NULL_BYTES !== 'false',
    maxLength: parseInt(process.env.SANITIZATION_MAX_LENGTH || '10000'),
    allowedTags: process.env.SANITIZATION_ALLOWED_TAGS?.split(',') || [],
  },

  // Audit Logging
  auditLogging: {
    logSuccessfulRequests: process.env.AUDIT_LOG_SUCCESSFUL_REQUESTS === 'true',
    logFailedRequests: process.env.AUDIT_LOG_FAILED_REQUESTS !== 'false',
    logSensitiveOperations:
      process.env.AUDIT_LOG_SENSITIVE_OPERATIONS !== 'false',
    logAuthenticationEvents:
      process.env.AUDIT_LOG_AUTHENTICATION_EVENTS !== 'false',
    logAuthorizationEvents:
      process.env.AUDIT_LOG_AUTHORIZATION_EVENTS !== 'false',
    logDataAccess: process.env.AUDIT_LOG_DATA_ACCESS !== 'false',
    includeRequestBody: process.env.AUDIT_LOG_INCLUDE_REQUEST_BODY === 'true',
    includeResponseBody: process.env.AUDIT_LOG_INCLUDE_RESPONSE_BODY === 'true',
    maxBodyLength: parseInt(process.env.AUDIT_LOG_MAX_BODY_LENGTH || '1000'),
  },

  // API Key Authentication
  apiKeyAuth: {
    requireApiKey: process.env.API_KEY_REQUIRED === 'true',
    validateIP: process.env.API_KEY_VALIDATE_IP !== 'false',
    validateOrigin: process.env.API_KEY_VALIDATE_ORIGIN !== 'false',
    logUsage: process.env.API_KEY_LOG_USAGE !== 'false',
    rateLimitPerKey: process.env.API_KEY_RATE_LIMIT !== 'false',
  },

  // Password Security
  passwordSecurity: {
    minLength: parseInt(process.env.PASSWORD_MIN_LENGTH || '8'),
    requireUppercase: process.env.PASSWORD_REQUIRE_UPPERCASE !== 'false',
    requireLowercase: process.env.PASSWORD_REQUIRE_LOWERCASE !== 'false',
    requireNumbers: process.env.PASSWORD_REQUIRE_NUMBERS !== 'false',
    requireSpecialChars: process.env.PASSWORD_REQUIRE_SPECIAL_CHARS !== 'false',
    maxAge: parseInt(process.env.PASSWORD_MAX_AGE || '90'), // days
    historyCount: parseInt(process.env.PASSWORD_HISTORY_COUNT || '5'),
  },

  // Session Security
  sessionSecurity: {
    maxAge: parseInt(process.env.SESSION_MAX_AGE || '86400000'), // 24 hours
    secure: process.env.SESSION_SECURE === 'true',
    httpOnly: process.env.SESSION_HTTP_ONLY !== 'false',
    sameSite:
      (process.env.SESSION_SAME_SITE as 'strict' | 'lax' | 'none') || 'strict',
    rolling: process.env.SESSION_ROLLING !== 'false',
  },

  // JWT Security
  jwtSecurity: {
    accessTokenExpiry: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshTokenExpiry: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    issuer: process.env.JWT_ISSUER || config.api.baseUrl,
    audience: process.env.JWT_AUDIENCE || config.api.baseUrl,
    algorithm: process.env.JWT_ALGORITHM || 'HS256',
  },

  // Brute Force Protection
  bruteForceProtection: {
    maxAttempts: parseInt(process.env.BRUTE_FORCE_MAX_ATTEMPTS || '5'),
    lockoutDuration: parseInt(
      process.env.BRUTE_FORCE_LOCKOUT_DURATION || '900000'
    ), // 15 minutes
    resetAttemptsAfter: parseInt(
      process.env.BRUTE_FORCE_RESET_ATTEMPTS_AFTER || '3600000'
    ), // 1 hour
  },

  // File Upload Security
  fileUploadSecurity: {
    maxFileSize: parseInt(process.env.FILE_UPLOAD_MAX_SIZE || '10485760'), // 10MB
    allowedMimeTypes: process.env.FILE_UPLOAD_ALLOWED_MIME_TYPES?.split(
      ','
    ) || [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'application/pdf',
      'text/plain',
    ],
    allowedExtensions: process.env.FILE_UPLOAD_ALLOWED_EXTENSIONS?.split(
      ','
    ) || ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf', '.txt'],
    scanForMalware: process.env.FILE_UPLOAD_SCAN_MALWARE === 'true',
    quarantineSuspiciousFiles: process.env.FILE_UPLOAD_QUARANTINE === 'true',
  },

  // Database Security
  databaseSecurity: {
    encryptSensitiveFields: process.env.DB_ENCRYPT_SENSITIVE_FIELDS === 'true',
    auditDatabaseChanges: process.env.DB_AUDIT_CHANGES !== 'false',
    backupEncryption: process.env.DB_BACKUP_ENCRYPTION === 'true',
    connectionEncryption: process.env.DB_CONNECTION_ENCRYPTION !== 'false',
  },
};

// Environment-specific configurations
export const getSecurityConfigForEnvironment = (
  env: string
): Partial<SecurityConfig> => {
  switch (env) {
    case 'development':
      return {
        securityHeaders: {
          enableHSTS: false,
          enableCSP: false,
          enableXSSProtection: true,
          enableContentTypeOptions: true,
          enableFrameOptions: true,
          enableReferrerPolicy: true,
          enablePermissionsPolicy: false,
        },
        auditLogging: {
          logSuccessfulRequests: true,
          logFailedRequests: true,
          logSensitiveOperations: true,
          logAuthenticationEvents: true,
          logAuthorizationEvents: true,
          logDataAccess: true,
          includeRequestBody: true,
          includeResponseBody: true,
          maxBodyLength: 2000,
        },
        apiKeyAuth: {
          requireApiKey: false,
          validateIP: false,
          validateOrigin: false,
          logUsage: true,
          rateLimitPerKey: false,
        },
      };

    case 'staging':
      return {
        securityHeaders: {
          enableHSTS: true,
          enableCSP: true,
          enableXSSProtection: true,
          enableContentTypeOptions: true,
          enableFrameOptions: true,
          enableReferrerPolicy: true,
          enablePermissionsPolicy: true,
        },
        auditLogging: {
          logSuccessfulRequests: false,
          logFailedRequests: true,
          logSensitiveOperations: true,
          logAuthenticationEvents: true,
          logAuthorizationEvents: true,
          logDataAccess: true,
          includeRequestBody: false,
          includeResponseBody: false,
          maxBodyLength: 1000,
        },
      };

    case 'production':
      return {
        securityHeaders: {
          enableHSTS: true,
          enableCSP: true,
          enableXSSProtection: true,
          enableContentTypeOptions: true,
          enableFrameOptions: true,
          enableReferrerPolicy: true,
          enablePermissionsPolicy: true,
        },
        auditLogging: {
          logSuccessfulRequests: false,
          logFailedRequests: true,
          logSensitiveOperations: true,
          logAuthenticationEvents: true,
          logAuthorizationEvents: true,
          logDataAccess: true,
          includeRequestBody: false,
          includeResponseBody: false,
          maxBodyLength: 500,
        },
        apiKeyAuth: {
          requireApiKey: true,
          validateIP: true,
          validateOrigin: true,
          logUsage: true,
          rateLimitPerKey: true,
        },
      };

    default:
      return {};
  }
};

export default securityConfig;
