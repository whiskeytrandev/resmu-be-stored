import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares/error-handler';
import { TierDoc } from '../models/tier';
import TierRepository, { ListTiersParams } from '../repositories/tier';
import { PaginatedResponse } from '../types';

export interface UpdateTierParams {
  tierId: string;
  name?: string;
  description?: string;
  referralCommission?: {
    hourlyPerReferree?: number;
    specificInsurance?: number;
    fullCoverageInsurance?: number;
    bothInsurance?: number;
    dailyLimit?: number;
  };
}

class TierService {
  private tierRepository: TierRepository;

  constructor() {
    this.tierRepository = new TierRepository();
  }

  async listTiers(
    params: ListTiersParams
  ): Promise<PaginatedResponse<TierDoc>> {
    return this.tierRepository.listTiers(params);
  }

  async updateTier(params: UpdateTierParams): Promise<TierDoc> {
    const { tierId, name, description, referralCommission } = params;

    const updateData: Partial<TierDoc> = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (description !== undefined) {
      updateData.description = description;
    }

    if (referralCommission !== undefined) {
      const currentTier = await this.tierRepository.findById(tierId);
      if (!currentTier) {
        throw new AppError('Tier not found', StatusCode.NOT_FOUND);
      }

      updateData.referralCommission = {
        hourlyPerReferree:
          referralCommission.hourlyPerReferree ??
          currentTier.referralCommission?.hourlyPerReferree ??
          0,
        specificInsurance:
          referralCommission.specificInsurance ??
          currentTier.referralCommission?.specificInsurance ??
          0,
        fullCoverageInsurance:
          referralCommission.fullCoverageInsurance ??
          currentTier.referralCommission?.fullCoverageInsurance ??
          0,
        bothInsurance:
          referralCommission.bothInsurance ??
          currentTier.referralCommission?.bothInsurance ??
          0,
        dailyLimit:
          referralCommission.dailyLimit ??
          currentTier.referralCommission?.dailyLimit ??
          0,
      };
    }

    const tier = await this.tierRepository.updateTier(tierId, updateData);

    if (!tier) {
      throw new AppError('Tier not found', StatusCode.NOT_FOUND);
    }

    return tier;
  }
}

const tierService = new TierService();
export default tierService;
