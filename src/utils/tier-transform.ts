import { TierDoc } from '../models/tier';
import { IdLike } from '../types/like';

export interface TransformedTier {
  id: IdLike;
  name: string;
  description?: string;
  order: number;
  referralCommission: {
    hourlyPerReferree: number;
    specificInsurance: number;
    fullCoverageInsurance: number;
    bothInsurance: number;
    dailyLimit: number;
  };
  createdAt?: Date;
  updatedAt?: Date;
}

export function transformTier(
  tier: TierDoc,
  options?: {
    includeTimestamps?: boolean;
  }
): TransformedTier {
  const { includeTimestamps = false } = options || {};

  const transformed: TransformedTier = {
    id: tier._id,
    name: tier.name,
    description: tier.description,
    order: tier.order,
    referralCommission: tier.referralCommission ?? {
      hourlyPerReferree: 0,
      specificInsurance: 0,
      fullCoverageInsurance: 0,
      bothInsurance: 0,
      dailyLimit: 0,
    },
  };

  if (includeTimestamps) {
    transformed.createdAt = tier.createdAt;
    transformed.updatedAt = tier.updatedAt;
  }

  return transformed;
}
