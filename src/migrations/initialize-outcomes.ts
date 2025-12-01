import config from '../config';
import { Outcome } from '../models/outcome';
import { logger } from '../utils/logger';

/**
 * Initialize default outcomes (famous football teams) if none exist
 */
export async function initializeOutcomes(): Promise<void> {
  try {
    // Check if outcomes already exist
    const existingOutcomeCount = await Outcome.countDocuments();
    if (existingOutcomeCount > 0) {
      return;
    }

    // Create default outcomes (famous football teams)
    const defaultOutcomes = [
      {
        name: 'Manchester United',
        logo: `${config.upload.path}/manchester.png`,
      },
      {
        name: 'Liverpool',
        logo: `${config.upload.path}/liverpool.png`,
      },
      {
        name: 'Arsenal',
        logo: `${config.upload.path}/liverpool.png`,
      },
      {
        name: 'Chelsea',
        logo: `${config.upload.path}/liverpool.png`,
      },
      {
        name: 'Manchester City',
        logo: `${config.upload.path}/liverpool.png`,
      },
      {
        name: 'Tottenham Hotspur',
        logo: `${config.upload.path}/manchester.png`,
      },
      {
        name: 'Real Madrid',
        logo: `${config.upload.path}/manchester.png`,
      },
      {
        name: 'Barcelona',
        logo: `${config.upload.path}/liverpool.png`,
      },
      {
        name: 'Bayern Munich',
        logo: `${config.upload.path}/liverpool.png`,
      },
      {
        name: 'Paris Saint-Germain',
        logo: `${config.upload.path}/liverpool.png`,
      },
      {
        name: 'Juventus',
        logo: `${config.upload.path}/liverpool.png`,
      },
      {
        name: 'AC Milan',
        logo: `${config.upload.path}/liverpool.png`,
      },
      {
        name: 'Inter Milan',
        logo: `${config.upload.path}/liverpool.png`,
      },
      {
        name: 'Atletico Madrid',
        logo: `${config.upload.path}/manchester.png`,
      },
      {
        name: 'Borussia Dortmund',
        logo: `${config.upload.path}/manchester.png`,
      },
    ];

    await Outcome.insertMany(defaultOutcomes);
  } catch (error) {
    logger.error('Error initializing default outcomes', {
      error: (error as Error).message,
      stack: (error as Error).stack,
    });
    throw error; // Re-throw to prevent app startup if outcome creation fails
  }
}
