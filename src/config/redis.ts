import { RedisClientType, createClient } from 'redis';

import logger from '../utils/logger';
import { config } from './index';

class RedisConfig {
  private client: RedisClientType | null = null;
  private isConnected = false;

  async connect(): Promise<RedisClientType> {
    if (this.client && this.isConnected) {
      return this.client;
    }

    try {
      const clientConfig: {
        socket: {
          host: string;
          port: number;
          connectTimeout: number;
        };
        database: number;
        password?: string;
      } = {
        socket: {
          host: config.redis.host,
          port: config.redis.port,
          connectTimeout: config.redis.connectTimeout,
        },
        database: config.redis.db,
      };

      // Add password if it's provided (even if empty string, some Redis instances require explicit auth)
      if (
        config.redis.password !== undefined &&
        config.redis.password !== null
      ) {
        clientConfig.password = config.redis.password;
        logger.debug(
          `Redis password configured: ${config.redis.password ? '[REDACTED]' : '[EMPTY]'}`
        );
      } else {
        logger.debug(
          'Redis password not configured - connecting without authentication'
        );
      }

      this.client = createClient(clientConfig);

      this.client.on('error', error => {
        logger.error('Redis Client Error:', error);
        this.isConnected = false;
      });

      this.client.on('connect', () => {
        logger.info('Redis Client Connected');
        this.isConnected = true;
      });

      this.client.on('disconnect', () => {
        logger.warn('Redis Client Disconnected');
        this.isConnected = false;
      });

      this.client.on('reconnecting', () => {
        logger.info('Redis Client Reconnecting...');
      });

      await this.client.connect();
      return this.client;
    } catch (error) {
      logger.error('Failed to connect to Redis:', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (this.client && this.isConnected) {
      await this.client.quit();
      this.isConnected = false;
      logger.info('Redis Client Disconnected');
    }
  }

  getClient(): RedisClientType | null {
    return this.client;
  }

  isClientConnected(): boolean {
    return this.isConnected;
  }
}

export const redisConfig = new RedisConfig();
export default redisConfig;
