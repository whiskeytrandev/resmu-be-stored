import { ClientSession } from 'mongoose';

import { TransactionContext, TransactionWrapper } from './transaction-wrapper';

/**
 * Helper function to execute operations with optional session support
 * Eliminates duplicate code when functions need to work both with and without transactions
 *
 * @param operation - The operation to execute
 * @param session - Optional session (if provided, operation runs directly; otherwise creates new transaction)
 * @returns Promise resolving to the result of the operation
 */
export async function withOptionalSession<T>(
  operation: (session: ClientSession) => Promise<T>,
  session?: ClientSession
): Promise<T> {
  if (session) {
    // If session is provided, use it directly (we're already in a transaction)
    return await operation(session);
  } else {
    // If no session provided, create a new transaction
    return await TransactionWrapper.withTransaction(
      async (context: TransactionContext) => {
        return await operation(context.session);
      }
    );
  }
}

/**
 * Helper function for operations that don't need to return a value
 * @param operation - The operation to execute
 * @param session - Optional session
 */
export async function withOptionalSessionVoid(
  operation: (session: ClientSession) => Promise<void>,
  session?: ClientSession
): Promise<void> {
  await withOptionalSession(operation, session);
}

/**
 * Generic helper function that can return any type
 * This is the most flexible version - use this when you need to return data
 * @param operation - The operation to execute
 * @param session - Optional session
 * @returns Promise resolving to the result of the operation
 */
export async function withOptionalSessionGeneric<T>(
  operation: (session: ClientSession) => Promise<T>,
  session?: ClientSession
): Promise<T> {
  return await withOptionalSession(operation, session);
}

/**
 * Helper function to create a transaction-aware method
 * This is useful for service methods that need to work both standalone and within existing transactions
 *
 * @param operation - The operation to execute
 * @returns A function that accepts the original parameters plus an optional session
 */
export function createTransactionAwareMethod<TArgs extends unknown[], TReturn>(
  operation: (session: ClientSession, ...args: TArgs) => Promise<TReturn>
) {
  return async (...args: [...TArgs, ClientSession?]): Promise<TReturn> => {
    const session = args[args.length - 1] as ClientSession | undefined;
    const operationArgs = args.slice(0, -1) as TArgs;

    return await withOptionalSession(
      sess => operation(sess, ...operationArgs),
      session
    );
  };
}

/**
 * Helper function to create a transaction-aware void method
 * @param operation - The operation to execute
 * @returns A function that accepts the original parameters plus an optional session
 */
export function createTransactionAwareVoidMethod<TArgs extends unknown[]>(
  operation: (session: ClientSession, ...args: TArgs) => Promise<void>
) {
  return async (...args: [...TArgs, ClientSession?]): Promise<void> => {
    const session = args[args.length - 1] as ClientSession | undefined;
    const operationArgs = args.slice(0, -1) as TArgs;

    await withOptionalSessionVoid(
      sess => operation(sess, ...operationArgs),
      session
    );
  };
}
