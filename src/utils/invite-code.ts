import crypto from 'crypto';

import { User } from '../models/user';
import { logger } from '../utils/logger';

/**
 * Generate a unique 6-character invite code
 * Contains both letters and numbers (uppercase)
 */
export async function generateUniqueInviteCode(): Promise<string> {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const codeLength = 6;
  let attempts = 0;
  const maxAttempts = 10;

  while (attempts < maxAttempts) {
    let code = '';

    // Generate random code
    for (let i = 0; i < codeLength; i++) {
      const randomIndex = crypto.randomInt(0, characters.length);
      code += characters[randomIndex];
    }

    // Check if code is unique
    try {
      const existingUser = await User.findOne({ inviteCode: code });
      if (!existingUser) {
        logger.debug('Generated unique invite code', {
          code,
          attempts: attempts + 1,
        });
        return code;
      }
    } catch (error) {
      logger.error('Error checking invite code uniqueness', {
        code,
        error: (error as Error).message,
      });
    }

    attempts++;
  }

  // Fallback: use timestamp + random if all attempts failed
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = crypto.randomInt(0, 999).toString().padStart(3, '0');
  const fallbackCode = (timestamp + random).slice(-6);

  logger.warn('Used fallback invite code generation', {
    code: fallbackCode,
    attempts,
  });

  return fallbackCode;
}

/**
 * Validate invite code format
 */
export function validateInviteCodeFormat(code: string): boolean {
  if (!code || typeof code !== 'string') {
    return false;
  }

  // Must be exactly 6 characters
  if (code.length !== 6) {
    return false;
  }

  // Must contain only letters and numbers
  const validPattern = /^[A-Z0-9]{6}$/;
  return validPattern.test(code.toUpperCase());
}
