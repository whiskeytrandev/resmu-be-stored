import bcrypt from 'bcryptjs';
import crypto from 'crypto';

export class PasswordUtil {
  private static readonly SALT_ROUNDS = 12;

  /**
   * Hash a password
   */
  static async hash(password: string): Promise<string> {
    return bcrypt.hash(password, this.SALT_ROUNDS);
  }

  /**
   * Compare password with hash
   */
  static async compare(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Generate a secure random token for email verification or password reset
   */
  static generateSecureToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Validate password strength
   */
  static validatePassword(password: string): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (password.length < 8) {
      errors.push('Password must be at least 8 characters long');
    }

    if (password.length > 128) {
      errors.push('Password must not exceed 128 characters');
    }

    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    if (!/\d/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Generate a random secure password
   */
  static generateSecurePassword(length: number = 16): string {
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';

    const allChars = lowercase + uppercase + numbers + symbols;

    let password = '';

    // Ensure at least one character from each category
    password += lowercase[Math.floor(Math.random() * lowercase.length)];
    password += uppercase[Math.floor(Math.random() * uppercase.length)];
    password += numbers[Math.floor(Math.random() * numbers.length)];
    password += symbols[Math.floor(Math.random() * symbols.length)];

    // Fill the rest randomly
    for (let i = 4; i < length; i++) {
      password += allChars[Math.floor(Math.random() * symbols.length)];
    }

    // Shuffle the password
    return password
      .split('')
      .sort(() => Math.random() - 0.5)
      .join('');
  }

  /**
   * Generate a strong password with configurable options
   */
  static generateStrongPassword(
    options: {
      length?: number;
      includeLowercase?: boolean;
      includeUppercase?: boolean;
      includeNumbers?: boolean;
      includeSymbols?: boolean;
      excludeSimilar?: boolean;
      excludeAmbiguous?: boolean;
    } = {}
  ): string {
    const {
      length = 16,
      includeLowercase = true,
      includeUppercase = true,
      includeNumbers = true,
      includeSymbols = true,
      excludeSimilar = true,
      excludeAmbiguous = true,
    } = options;

    let charset = '';
    let password = '';

    // Build character set based on options
    if (includeLowercase) {
      charset += 'abcdefghijklmnopqrstuvwxyz';
    }
    if (includeUppercase) {
      charset += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    }
    if (includeNumbers) {
      charset += '0123456789';
    }
    if (includeSymbols) {
      charset += '!@#$%^&*()_+-=[]{}|;:,.<>?';
    }

    // Remove similar characters if requested
    if (excludeSimilar) {
      charset = charset.replace(/[il1Lo0O]/g, '');
    }

    // Remove ambiguous characters if requested
    if (excludeAmbiguous) {
      charset = charset.replace(/[{}[\]()\/\\'":;.,<>?]/g, '');
    }

    // Ensure minimum length
    const minLength = Math.max(length, 8);

    // Generate password ensuring at least one character from each selected category
    if (includeLowercase) {
      password += 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)];
    }
    if (includeUppercase) {
      password += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)];
    }
    if (includeNumbers) {
      password += '0123456789'[Math.floor(Math.random() * 10)];
    }
    if (includeSymbols) {
      const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';
      password += symbols[Math.floor(Math.random() * symbols.length)];
    }

    // Fill remaining length with random characters from charset
    const remainingLength = minLength - password.length;
    for (let i = 0; i < remainingLength; i++) {
      password += charset[Math.floor(Math.random() * charset.length)];
    }

    // Shuffle the password to avoid predictable patterns
    return password
      .split('')
      .sort(() => Math.random() - 0.5)
      .join('');
  }

  /**
   * Generate a memorable strong password using words
   */
  static generateMemorablePassword(
    wordCount: number = 4,
    separator: string = '-',
    includeNumbers: boolean = true
  ): string {
    const commonWords = [
      'apple',
      'banana',
      'cherry',
      'dragon',
      'eagle',
      'forest',
      'garden',
      'harbor',
      'island',
      'jungle',
      'knight',
      'lemon',
      'mountain',
      'ocean',
      'planet',
      'queen',
      'river',
      'sunset',
      'tiger',
      'umbrella',
      'village',
      'winter',
      'xylophone',
      'yellow',
    ];

    let password = '';

    for (let i = 0; i < wordCount; i++) {
      if (i > 0) password += separator;

      const word = commonWords[Math.floor(Math.random() * commonWords.length)];
      // Randomly capitalize some words
      password +=
        Math.random() > 0.5
          ? word
          : word.charAt(0).toUpperCase() + word.slice(1);

      // Add random numbers if requested
      if (includeNumbers && Math.random() > 0.7) {
        password += Math.floor(Math.random() * 100);
      }
    }

    return password;
  }

  /**
   * Hash a token for secure storage (for email verification, password reset)
   */
  static hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * Generate token with expiration
   */
  static generateTokenWithExpiry(expirationMinutes: number = 60): {
    token: string;
    hashedToken: string;
    expiresAt: Date;
  } {
    const token = this.generateSecureToken();
    const hashedToken = this.hashToken(token);
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + expirationMinutes);

    return {
      token,
      hashedToken,
      expiresAt,
    };
  }
}

export default PasswordUtil;
