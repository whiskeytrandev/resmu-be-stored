import { Tier } from '../models/tier';
import { Role, User } from '../models/user';
import { GroupService } from '../services/group';
import { logger } from '../utils/logger';
import PasswordUtil from '../utils/password';

/**
 * Initialize default admin user if none exists
 */
export async function initializeAdmin(): Promise<void> {
  const groupService = new GroupService();

  try {
    // Get admin credentials from environment
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || !adminPassword) {
      logger.warn('Admin credentials not found in environment variables', {
        hasEmail: !!adminEmail,
        hasPassword: !!adminPassword,
      });
      return;
    }

    // Check if admin already exists
    const [existingAdmin, adminTier, hashedPassword] = await Promise.all([
      User.findOne({ role: Role.ADMIN }),
      Tier.findOne({ order: 0 }),
      PasswordUtil.hash(adminPassword),
    ]);

    if (existingAdmin) {
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(adminEmail)) {
      logger.error('Invalid admin email format', { email: adminEmail });
      return;
    }

    if (!adminTier) {
      logger.error(
        'Admin tier (order 0) not found. Please run tier migration first.'
      );
      return;
    }

    const adminUser = new User({
      email: adminEmail,
      password: hashedPassword,
      role: Role.ADMIN,
      inviteCode: 'AAAAAA',
      tierId: adminTier._id,
      personalInfo: {
        firstName: process.env.ADMIN_FIRST_NAME || 'System',
        lastName: process.env.ADMIN_LAST_NAME || 'Administrator',
        dateOfBirth: process.env.ADMIN_DATE_OF_BIRTH || '1990-01-01',
      },
      wallet: {
        balance: 1_000_000,
        updatedAt: new Date(),
      },
      flags: {
        isEmailVerified: true,
      },
    });

    await adminUser.save();
    await groupService.createUserGroups(adminUser._id.toString());
  } catch (error) {
    logger.error('Error initializing admin user', {
      error: (error as Error).message,
      stack: (error as Error).stack,
    });
    throw error; // Re-throw to prevent app startup if admin creation fails
  }
}
