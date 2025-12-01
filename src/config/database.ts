import mongoose from 'mongoose';

import { initializeAdmin } from '../migrations/initialize-admin';
import { initializeDemoData } from '../migrations/initialize-demo-data';
import { initializeOutcomes } from '../migrations/initialize-outcomes';
import { initializeTiers } from '../migrations/initialize-tiers';
import { logger } from '../utils/logger';

export interface DatabaseConfig {
  uri: string;
  options?: mongoose.ConnectOptions;
}

class Database {
  private static instance: Database;
  private isConnected = false;

  private constructor() {}

  public static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  public async connect(config: DatabaseConfig): Promise<void> {
    if (this.isConnected) {
      logger.warn('Database already connected');
      return;
    }

    try {
      const defaultOptions: mongoose.ConnectOptions = {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 30000, // Increased for cloud connections
        socketTimeoutMS: 45000,
        bufferCommands: false,
      };

      logger.info('Connecting to database', {
        uri: config.uri.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@'),
      });

      const options = { ...defaultOptions, ...config.options };

      await mongoose.connect(config.uri, options);
      this.isConnected = true;

      logger.info('Database connected successfully', {
        uri: config.uri.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@'), // Hide credentials
      });

      // Run migrations
      await this.runMigrations();

      // Handle connection events
      mongoose.connection.on('error', error => {
        logger.error('Database connection error', { error: error.message });
      });

      mongoose.connection.on('disconnected', () => {
        logger.warn('Database disconnected');
        this.isConnected = false;
      });

      mongoose.connection.on('reconnected', () => {
        logger.info('Database reconnected');
        this.isConnected = true;
      });
    } catch (error) {
      logger.error('Database connection failed', {
        error: (error as Error).message,
      });
      throw error;
    }
  }

  public async disconnect(): Promise<void> {
    if (!this.isConnected) {
      return;
    }

    try {
      await mongoose.connection.close();
      this.isConnected = false;
      logger.info('Database disconnected successfully');
    } catch (error) {
      logger.error('Error disconnecting from database', {
        error: (error as Error).message,
      });
      throw error;
    }
  }

  public getConnectionStatus(): boolean {
    return this.isConnected;
  }

  private async runMigrations(): Promise<void> {
    try {
      logger.info('Running database migrations...');

      await initializeTiers();
      await initializeAdmin();
      await initializeOutcomes();
      await initializeDemoData();

      logger.info('Database migrations completed successfully');
    } catch (error) {
      logger.error('Error running migrations', {
        error: (error as Error).message,
      });
      // Don't throw here to prevent app from crashing
      // Migrations are non-critical for app startup
    }
  }
}

export const database = Database.getInstance();
export default database;
