import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

export const config = {
  // Server Configuration
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Database Configuration
  database: {
    uri:
      process.env.MONGODB_URI || 'mongodb://localhost:27017/express-template',
    name: process.env.DB_NAME || 'express_template',
  },

  // JWT Configuration
  jwt: {
    accessSecret:
      process.env.JWT_ACCESS_SECRET || 'your-super-secret-access-token-key',
    refreshSecret:
      process.env.JWT_REFRESH_SECRET || 'your-super-secret-refresh-token-key',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1d',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  // Email Configuration
  email: {
    service: process.env.EMAIL_SERVICE || 'gmail',
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '587', 10),
    secure: process.env.EMAIL_SECURE === 'true',
    user: process.env.EMAIL_USER || '',
    password: process.env.EMAIL_PASSWORD || '',
    from: process.env.EMAIL_FROM || 'noreply@yourapp.com',
  },

  sendgrid: {
    apiKey: process.env.SENDGRID_API_KEY || '',
    fromEmail: process.env.SENDGRID_FROM_EMAIL || '',
    fromName: process.env.SENDGRID_FROM_NAME || '',
  },

  // Client URLs
  client: {
    url:
      process.env.CLIENT_URL || `http://localhost:${process.env.PORT || 4000}`,
    resetPasswordUrl:
      process.env.RESET_PASSWORD_URL || 'http://localhost:4000/reset-password',
    verifyEmailUrl:
      process.env.VERIFY_EMAIL_URL || 'http://localhost:4000/verify-email',
  },

  // API Configuration
  api: {
    baseUrl:
      process.env.API_BASE_URL ||
      `http://localhost:${process.env.PORT || 4000}`,
    version: process.env.API_VERSION || 'v1',
    prefix: '/api',
  },

  // Logging Configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    dir: process.env.LOG_DIR || 'logs',
  },

  // Security Configuration
  security: {
    rateLimitWindowMs: 1 * 60 * 1000, // 1 minute
    rateLimitMaxRequests: 100, // limit each IP to 100 requests per windowMs
  },

  // CORS Configuration
  cors: {
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',').map(origin => origin.trim())
      : [
          'http://localhost:3000',
          'http://127.0.0.1:3000',
          'http://localhost:3001',
          'http://127.0.0.1:3001',
          'http://0.0.0.0:3000',
          'http://0.0.0.0:3001',
        ],
    credentials: true,
  },

  // Upload Configuration
  upload: {
    path: process.env.UPLOAD_PATH || '/uploads',
  },

  // Redis Configuration
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
    ttl: parseInt(process.env.REDIS_TTL || '3600', 10), // Default 1 hour
    connectTimeout: parseInt(process.env.REDIS_CONNECT_TIMEOUT || '10000', 10),
    commandTimeout: parseInt(process.env.REDIS_COMMAND_TIMEOUT || '5000', 10),
  },
};

export const apiUrl = `${config.api.baseUrl}${config.api.prefix}/${config.api.version}`;

export default config;
