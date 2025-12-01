import { createApp } from './app';
import config from './config';
import { database } from './config/database';
import { redisConfig } from './config/redis';
import {
  setupMatchGroupStatusCronJobs,
  setupReferralCommissionCronJobs,
} from './utils/cron-jobs';
import { logger } from './utils/logger';

async function startServer(): Promise<void> {
  try {
    // Connect to Redis first (before database migrations)
    try {
      await redisConfig.connect();
      logger.info('Redis connected successfully');
    } catch (error) {
      logger.warn('Redis connection failed, continuing without cache', {
        error: (error as Error).message,
      });
    }

    // Connect to database (migrations may need Redis)
    await database.connect({
      uri: config.database.uri,
      options: {
        dbName: config.database.name,
      },
    });

    // Create Express app
    const app = createApp();

    // Setup cron jobs
    setupReferralCommissionCronJobs();
    setupMatchGroupStatusCronJobs();

    // Start server
    const server = app.listen(config.port, () => {
      logger.info(`Server started successfully`, {
        port: config.port,
        environment: config.nodeEnv,
        apiVersion: config.api.version,
        database: config.database.name,
      });
    });

    // Graceful shutdown
    const gracefulShutdown = async (signal: string) => {
      logger.info(`Received ${signal}. Starting graceful shutdown...`);

      server.close(async () => {
        try {
          await database.disconnect();
          await redisConfig.disconnect();
          logger.info('Server shut down gracefully');
          process.exit(0);
        } catch (error) {
          logger.error('Error during graceful shutdown', {
            error: (error as Error).message,
          });
          process.exit(1);
        }
      });

      // Force shutdown after 30 seconds
      setTimeout(() => {
        logger.error('Forceful shutdown after timeout');
        process.exit(1);
      }, 30000);
    };

    // Handle shutdown signals
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle uncaught exceptions
    process.on('uncaughtException', error => {
      logger.error('Uncaught Exception', {
        error: error.message,
        stack: error.stack,
      });
      // gracefulShutdown('uncaughtException');
    });

    // Handle unhandled rejections
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection', {
        reason: String(reason),
        promise: String(promise),
      });
      // gracefulShutdown('unhandledRejection');
    });
  } catch (error) {
    logger.error('Failed to start server', {
      error: (error as Error).message,
      stack: (error as Error).stack,
    });
    process.exit(1);
  }
}

// Start the server
startServer();
