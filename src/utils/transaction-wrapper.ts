import { ClientSession, startSession } from 'mongoose';

import { logger } from './logger';

export interface TransactionOptions {
  retries?: number;
  retryDelay?: number;
  maxRetryDelay?: number;
}

export interface TransactionContext {
  session: ClientSession;
  abort: () => Promise<void>;
  commit: () => Promise<void>;
}

/**
 * Transaction wrapper utility for MongoDB operations
 * Ensures data integrity by wrapping operations in database transactions
 */
export class TransactionWrapper {
  private static readonly DEFAULT_OPTIONS: Required<TransactionOptions> = {
    retries: 3,
    retryDelay: 100,
    maxRetryDelay: 1000,
  };

  /**
   * Execute operations within a MongoDB transaction
   * @param operations - Function containing database operations
   * @param options - Transaction options
   * @returns Promise resolving to the result of operations
   */
  static async withTransaction<T>(
    operations: (context: TransactionContext) => Promise<T>,
    options: TransactionOptions = {}
  ): Promise<T> {
    const config = { ...this.DEFAULT_OPTIONS, ...options };
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= config.retries; attempt++) {
      const session = await startSession();

      try {
        return await session.withTransaction(async () => {
          const context: TransactionContext = {
            session,
            abort: async () => {
              await session.abortTransaction();
            },
            commit: async () => {
              await session.commitTransaction();
            },
          };

          return await operations(context);
        });
      } catch (error) {
        lastError = error as Error;

        logger.warn(`Transaction attempt ${attempt + 1} failed`, {
          error: lastError.message,
          attempt: attempt + 1,
          maxRetries: config.retries,
        });

        if (attempt < config.retries) {
          const delay = Math.min(
            config.retryDelay * Math.pow(2, attempt),
            config.maxRetryDelay
          );

          await this.delay(delay);
        }
      } finally {
        await session.endSession();
      }
    }

    logger.error('Transaction failed after all retries', {
      error: lastError?.message,
      totalAttempts: config.retries + 1,
    });

    throw lastError || new Error('Transaction failed');
  }

  /**
   * Execute multiple operations in parallel within a single transaction
   * @param operations - Array of functions containing database operations
   * @param options - Transaction options
   * @returns Promise resolving to array of results
   */
  static async withParallelTransaction<T>(
    operations: Array<(context: TransactionContext) => Promise<T>>,
    options: TransactionOptions = {}
  ): Promise<T[]> {
    return this.withTransaction(async context => {
      return Promise.all(operations.map(op => op(context)));
    }, options);
  }

  /**
   * Execute operations sequentially within a single transaction
   * @param operations - Array of functions containing database operations
   * @param options - Transaction options
   * @returns Promise resolving to array of results
   */
  static async withSequentialTransaction<T>(
    operations: Array<(context: TransactionContext) => Promise<T>>,
    options: TransactionOptions = {}
  ): Promise<T[]> {
    return this.withTransaction(async context => {
      const results: T[] = [];
      for (const operation of operations) {
        const result = await operation(context);
        results.push(result);
      }
      return results;
    }, options);
  }

  /**
   * Create a transaction context for manual session management
   * @returns Promise resolving to transaction context
   */
  static async createTransactionContext(): Promise<TransactionContext> {
    const session = await startSession();

    return {
      session,
      abort: async () => {
        await session.abortTransaction();
        await session.endSession();
      },
      commit: async () => {
        await session.commitTransaction();
        await session.endSession();
      },
    };
  }

  /**
   * Utility method to add delay between retries
   * @param ms - Delay in milliseconds
   */
  private static delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Decorator for methods that should run within a transaction
 * @param options - Transaction options
 */
export function WithTransaction(options: TransactionOptions = {}) {
  return function (
    target: unknown,
    propertyName: string,
    descriptor: PropertyDescriptor
  ) {
    const method = descriptor.value;

    descriptor.value = async function (...args: unknown[]) {
      return TransactionWrapper.withTransaction(async context => {
        // Inject session into the method context
        (
          this as { __transactionContext?: TransactionContext }
        ).__transactionContext = context;
        return method.apply(this, args);
      }, options);
    };

    return descriptor;
  };
}

/**
 * Get the current transaction context from a service instance
 * @param instance - Service instance
 * @returns Transaction context or null if not in transaction
 */
export function getTransactionContext(instance: {
  __transactionContext?: TransactionContext;
}): TransactionContext | null {
  return instance.__transactionContext || null;
}

export default TransactionWrapper;
