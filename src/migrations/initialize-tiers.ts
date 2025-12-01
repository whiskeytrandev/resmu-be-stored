import { Tier } from '../models/tier';
import { logger } from '../utils/logger';

/**
 * Initialize default tiers (0-10) if none exist
 */
export async function initializeTiers(): Promise<void> {
  try {
    // Check if tiers already exist
    const existingTierCount = await Tier.countDocuments();

    if (existingTierCount > 0) {
      return;
    }

    // Create default tiers (0-10) with optimized commission rates
    const defaultTiers = [
      {
        name: 'Tier 0',
        description: 'Admin',
        reward: 0,
        commission: 0, // Admin gets no commission
        order: 0,
      },
      {
        name: 'Tier 1',
        description: 'Diamond',
        reward: 1000,
        commission: 5,
        order: 1,
      },
      {
        name: 'Tier 2',
        description: 'Platinum',
        reward: 900,
        commission: 3,
        order: 2,
      },
      {
        name: 'Tier 3',
        description: 'Gold',
        reward: 800,
        commission: 2,
        order: 3,
      },
      {
        name: 'Tier 4',
        description: 'Silver',
        reward: 700,
        commission: 1.5,
        order: 4,
      },
      {
        name: 'Tier 5',
        description: 'Bronze',
        reward: 600,
        commission: 1.2,
        order: 5,
      },
      {
        name: 'Tier 6',
        description: 'Copper',
        reward: 500,
        commission: 1,
        order: 6,
      },
      {
        name: 'Tier 7',
        description: 'Iron',
        reward: 400,
        commission: 0.8,
        order: 7,
      },
      {
        name: 'Tier 8',
        description: 'Steel',
        reward: 300,
        commission: 0.6,
        order: 8,
      },
      {
        name: 'Tier 9',
        description: 'Tin',
        reward: 200,
        commission: 0.4,
        order: 9,
      },
      {
        name: 'Tier 10',
        description: 'Basic',
        reward: 100,
        commission: 0.2,
        order: 10,
      },
    ];

    await Tier.insertMany(defaultTiers);
  } catch (error) {
    logger.error('Error initializing default tiers', {
      error: (error as Error).message,
    });
    throw error;
  }
}
