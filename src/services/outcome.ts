import fs from 'fs';
import path from 'path';

import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares/error-handler';
import { OutcomeDoc } from '../models/outcome';
import OutcomeRepository, { ListOutcomesParams } from '../repositories/outcome';
import { PaginatedResponse } from '../types';
import { logger } from '../utils/logger';

export interface CreateOutcomeParams {
  name: string;
  logo: string;
}

export interface UpdateOutcomeParams {
  outcomeId: string;
  name?: string;
  logo?: string;
}

class OutcomeService {
  private outcomeRepository: OutcomeRepository;

  constructor() {
    this.outcomeRepository = new OutcomeRepository();
  }

  async createOutcome(params: CreateOutcomeParams): Promise<OutcomeDoc> {
    const { name, logo } = params;

    return this.outcomeRepository.createOutcome({ name, logo });
  }

  async listOutcomes(
    params: ListOutcomesParams
  ): Promise<PaginatedResponse<OutcomeDoc>> {
    return this.outcomeRepository.listOutcomes(params);
  }

  async updateOutcome(params: UpdateOutcomeParams): Promise<OutcomeDoc> {
    const { outcomeId, name, logo } = params;

    const outcome = await this.outcomeRepository.findById(outcomeId);

    if (!outcome) {
      throw new AppError('Outcome not found', StatusCode.NOT_FOUND);
    }

    const oldLogo = outcome.logo;

    const updateData: Partial<OutcomeDoc> = {};
    if (name !== undefined && name !== outcome.name) {
      updateData.name = name;
    }

    if (logo !== undefined) {
      updateData.logo = logo;
    }

    const updatedOutcome = await this.outcomeRepository.updateOutcome(
      outcomeId,
      updateData
    );

    if (!updatedOutcome) {
      throw new AppError(
        'Unable to update outcome. Please try again later.',
        StatusCode.INTERNAL_SERVER_ERROR
      );
    }

    // Delete old logo file if logo was updated
    if (logo !== undefined && oldLogo && oldLogo !== '') {
      try {
        const oldLogoPath = oldLogo.startsWith('/')
          ? oldLogo.slice(1)
          : oldLogo;

        const fullPath = path.join(process.cwd(), oldLogoPath);
        if (fs.existsSync(fullPath)) {
          fs.unlinkSync(fullPath);
          logger.debug('Deleted old logo file', { path: oldLogoPath });
        }
      } catch (error) {
        logger.warn('Failed to delete old logo file', {
          path: oldLogo,
          error: (error as Error).message,
        });
      }
    }

    return updatedOutcome;
  }

  async deleteOutcome(outcomeId: string): Promise<void> {
    const outcome = await this.outcomeRepository.findById(outcomeId);

    if (!outcome) {
      throw new AppError('Outcome not found', StatusCode.NOT_FOUND);
    }

    const isUsed = await this.outcomeRepository.checkIfUsedInMatch(outcomeId);

    if (isUsed) {
      throw new AppError(
        'This outcome cannot be deleted because it is currently being used in matches',
        StatusCode.CONFLICT
      );
    }

    const logoPath = outcome.logo;

    await this.outcomeRepository.deleteOutcome(outcomeId);

    // Delete logo file if exists
    if (logoPath && logoPath !== '') {
      try {
        const relativePath = logoPath.startsWith('/')
          ? logoPath.slice(1)
          : logoPath;

        const fullPath = path.join(process.cwd(), relativePath);
        if (fs.existsSync(fullPath)) {
          fs.unlinkSync(fullPath);
          logger.debug('Deleted logo file', { path: relativePath });
        }
      } catch (error) {
        logger.warn('Failed to delete logo file', {
          path: logoPath,
          error: (error as Error).message,
        });
      }
    }
  }
}

const outcomeService = new OutcomeService();
export default outcomeService;
