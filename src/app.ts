import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Application } from 'express';
import helmet from 'helmet';
import path from 'path';

import config from './config';
import { setupSwagger } from './config/swagger';
import { StatusCode } from './enums/status-code';
import {
  developmentSecurityHeaders,
  errorHandler,
  generalRateLimit,
  notFoundHandler,
  productionAuditLogger,
  // Advanced Security Middlewares
  productionPathnameSecurity,
  productionSecurityHeaders,
  requestLogger,
  serverSecuritySanitization,
} from './middlewares';
import routes from './routes';

// Dynamic security headers selection based on environment
function getSecurityHeaders() {
  const securityConfig = (() => {
    switch (config.nodeEnv) {
      case 'development':
        return { headers: developmentSecurityHeaders, name: 'development' };
      case 'staging':
        return {
          headers: productionSecurityHeaders,
          name: 'production/staging',
        };
      case 'production':
        return {
          headers: productionSecurityHeaders,
          name: 'production/staging',
        };
      default:
        return {
          headers: developmentSecurityHeaders,
          name: 'development (default)',
        };
    }
  })();

  console.log(
    `🔒 Security Headers: Using ${securityConfig.name} configuration for NODE_ENV=${config.nodeEnv}`
  );
  return securityConfig.headers;
}

export function createApp(): Application {
  const app: Application = express();

  // Enhanced Security middleware
  app.use(
    helmet({
      contentSecurityPolicy: false, // Disable CSP for API (handled by custom middleware)
      crossOriginEmbedderPolicy:
        config.nodeEnv === 'production' || config.nodeEnv === 'staging',
      crossOriginResourcePolicy:
        config.nodeEnv === 'production' || config.nodeEnv === 'staging',
    })
  );

  // Custom security headers (more comprehensive than helmet)
  app.use(getSecurityHeaders());

  // CORS configuration
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);

        // Check if origin is in allowed list
        const allowedOrigins = Array.isArray(config.cors.origin)
          ? config.cors.origin
          : [config.cors.origin];

        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }

        // In development, be more permissive for localhost variations
        if (config.nodeEnv === 'development') {
          const isLocalhost =
            origin &&
            (origin.includes('localhost') ||
              origin.includes('127.0.0.1') ||
              origin.includes('0.0.0.0'));

          if (isLocalhost) {
            console.warn(
              `CORS: Allowing localhost origin ${origin} in development mode`
            );
            return callback(null, true);
          }
        }

        return callback(new Error('Not allowed by CORS'), false);
      },
      credentials: config.cors.credentials,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Requested-With',
        'Accept',
        'Origin',
        'Access-Control-Request-Method',
        'Access-Control-Request-Headers',
        'Access-Control-Allow-Credentials',
        'Cache-Control',
        'Pragma',
      ],
      exposedHeaders: ['Authorization'],
      optionsSuccessStatus: 200, // Some legacy browsers choke on 204
      preflightContinue: false,
    })
  );

  // Advanced Rate limiting (replaces basic rate limiting)
  app.use(generalRateLimit);

  // Compression middleware
  app.use(compression());

  // Body parsing middleware
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());

  // Pathname security middleware - protect against pathname attacks
  app.use(productionPathnameSecurity);

  // Request sanitization middleware with server attack prevention
  app.use(serverSecuritySanitization);

  // Request logging middleware
  app.use(requestLogger);

  // Audit logging middleware
  app.use(productionAuditLogger);

  // Setup Swagger documentation
  setupSwagger(app);

  // Static files - Debug logging
  const uploadsPath = path.join(process.cwd(), 'uploads');

  // Health check endpoints (before static files for better performance)
  app.get('/health', (req, res) => {
    res.status(StatusCode.OK).json({
      success: 1,
      data: {
        status: 'healthy',
        uptime: process.uptime(),
        environment: config.nodeEnv,
        version: config.api.version,
      },
    });
  });

  // Root endpoint
  app.get('/', (req, res) => {
    res.status(StatusCode.OK).json({
      success: 1,
      data: {
        version: config.api.version,
        environment: config.nodeEnv,
      },
    });
  });

  // Robots.txt endpoint - Block all crawlers
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain');
    res.send('User-agent: *\nDisallow: /');
  });

  // Static files (before API routes to avoid conflicts)
  app.use('/uploads', express.static(uploadsPath));

  // API routes
  app.use(`${config.api.prefix}/${config.api.version}`, routes);

  // 404 handler (must be last before error handler)
  app.use(notFoundHandler);

  // Global error handler (must be last)
  app.use(errorHandler);

  return app;
}

export default createApp;
