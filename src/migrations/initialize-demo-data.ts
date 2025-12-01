import { Group, GroupSide } from '../models/group';
import { Referral } from '../models/referral';
import { Tier } from '../models/tier';
import { Role, User } from '../models/user';
import { logger } from '../utils/logger';
import PasswordUtil from '../utils/password';
import { TransactionWrapper } from '../utils/transaction-wrapper';

export async function initializeDemoData(): Promise<void> {
  try {
    const existingUserCount = await User.countDocuments();
    if (existingUserCount > 1) {
      return;
    }

    const [admin, tiers] = await Promise.all([
      User.findOne({ role: Role.ADMIN }),
      Tier.find().sort({ order: 1 }),
    ]);

    if (!admin) {
      logger.error('Admin user not found. Please run admin migration first.');
      return;
    }
    if (tiers.length === 0) {
      logger.error('No tiers found. Please run tier migration first.');
      return;
    }

    // Get specific tiers and categories for demo data
    const adminTier = tiers.find(t => t.order === 0);
    const userTier1 = tiers.find(t => t.order === 1);
    const userTier2 = tiers.find(t => t.order === 2);
    const userTier3 = tiers.find(t => t.order === 3);

    if (!adminTier || !userTier1 || !userTier2 || !userTier3) {
      logger.error('Required tiers not found. Please ensure tiers 0-3 exist.');
      return;
    }

    // Hash passwords for demo users
    const demoPassword = 'Demo123!';
    const hashedPassword = await PasswordUtil.hash(demoPassword);

    // Create users in transaction
    await TransactionWrapper.withTransaction(async context => {
      const { session } = context;

      // Create demo users (skip admin as it already exists)
      const users = [
        {
          personalInfo: {
            firstName: 'John',
            lastName: 'Doe',
            dateOfBirth: new Date('1990-05-15'),
            avatar: '/uploads/avatar-1.jpg',
            updatedAt: new Date(),
          },
          email: 'john.doe@demo.com',
          password: hashedPassword,
          role: Role.USER,
          inviteCode: 'JOHN123',
          wallet: {
            balance: 1050, // 1000 (deposit) - 100 (bet1) - 150 (bet3) + 300 (reward) = 1050
            points: 2500,
            updatedAt: new Date(),
          },
          flags: {
            isDisabled: false,
            isDeleted: false,
            isEmailVerified: true,
            isCreatedByAdmin: false,
            hasRecentBet: true,
          },
          tierId: userTier1._id,
        },
        {
          personalInfo: {
            firstName: 'Jane',
            lastName: 'Smith',
            dateOfBirth: new Date('1985-08-22'),
            avatar: '/uploads/avatar-2.jpg',
            updatedAt: new Date(),
          },
          email: 'jane.smith@demo.com',
          password: hashedPassword,
          role: Role.USER,
          inviteCode: 'JANE456',
          wallet: {
            balance: 1750, // 2000 (deposit) - 250 (bet2) = 1750
            points: 3800,
            updatedAt: new Date(),
          },
          flags: {
            isDisabled: false,
            isDeleted: false,
            isEmailVerified: true,
            isCreatedByAdmin: false,
            hasRecentBet: true,
          },
          tierId: userTier2._id,
        },
        {
          personalInfo: {
            firstName: 'Mike',
            lastName: 'Johnson',
            dateOfBirth: new Date('1992-03-10'),
            avatar: '/uploads/avatar-3.jpg',
            updatedAt: new Date(),
          },
          email: 'mike.johnson@demo.com',
          password: hashedPassword,
          role: Role.USER,
          inviteCode: 'MIKE789',
          wallet: {
            balance: 500, // 500 (deposit) - 0 (no bets) = 500
            points: 1500,
            updatedAt: new Date(),
          },
          flags: {
            isDisabled: false,
            isDeleted: false,
            isEmailVerified: true,
            isCreatedByAdmin: false,
            hasRecentBet: false,
          },
          tierId: userTier3._id,
        },
      ].concat(
        Array.from({ length: 100 }, (_, index) => ({
          personalInfo: {
            firstName: `User ${index + 1}`,
            lastName: '',
            dateOfBirth: new Date('1990-05-15'),
            avatar: '',
            updatedAt: new Date(),
          },
          email: `user${index + 1}@demo.com`,
          password: hashedPassword,
          role: Role.USER,
          inviteCode: `USER${(index + 1).toString().padStart(3, '0')}`,
          wallet: {
            balance: 1050, // 1000 (deposit) - 100 (bet1) - 150 (bet3) + 300 (reward) = 1050
            points: 2500,
            updatedAt: new Date(),
          },
          flags: {
            isDisabled: false,
            isDeleted: false,
            isEmailVerified: true,
            isCreatedByAdmin: false,
            hasRecentBet: false,
          },
          tierId: userTier1._id,
        }))
      );

      // Insert users
      const userDocs = await User.insertMany(users, { session });

      const john = userDocs.find(user => user.email === 'john.doe@demo.com');
      const jane = userDocs.find(user => user.email === 'jane.smith@demo.com');
      const mike = userDocs.find(
        user => user.email === 'mike.johnson@demo.com'
      );

      const groups = userDocs
        .map(user => [
          {
            side: GroupSide.LEFT,
            ownerId: user._id,
          },
          {
            side: GroupSide.RIGHT,
            ownerId: user._id,
          },
        ])
        .flat();
      await Group.insertMany(groups, { session });

      const referrals = [
        {
          referrerId: admin._id,
          referreeId: john?._id,
        },
        {
          referrerId: john?._id,
          referreeId: jane?._id,
        },
        {
          referrerId: jane?._id,
          referreeId: mike?._id,
        },
      ].concat(
        Array.from({ length: 100 }, (_, index) => {
          const user = userDocs.find(
            user => user.email === `user${index + 1}@demo.com`
          );
          return {
            referrerId: admin._id,
            referreeId: user?._id,
          };
        })
      );

      await Referral.insertMany(referrals, { session });
    });
  } catch (error) {
    logger.error('Error initializing demo data', {
      error: (error as Error).message,
      stack: (error as Error).stack,
    });
    throw error;
  }
}
