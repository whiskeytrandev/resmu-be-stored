import { Tier, TierDoc } from '../models/tier';
import { PaginatedResponse, PaginationOptions } from '../types';
import { combineFilters, extractSortFromFilters } from '../utils/sort';

export interface ListTiersParams {
  paginationOptions: PaginationOptions;
  search?: string;
}

class TierRepository {
  constructor() {}

  async findById(tierId: string): Promise<TierDoc | null> {
    return Tier.findById(tierId);
  }

  async findByOrder(order: number): Promise<TierDoc | null> {
    return Tier.findOne({ order });
  }

  async findLowestTier(): Promise<TierDoc | null> {
    return Tier.findOne().sort({ order: 1 });
  }

  async listTiers(
    params: ListTiersParams
  ): Promise<PaginatedResponse<TierDoc>> {
    const { paginationOptions, search } = params;
    const { page, limit } = paginationOptions;

    let filter: Record<string, unknown> = {};

    if (search && search.trim().length > 0) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    filter = combineFilters(filter, paginationOptions);

    const sort = extractSortFromFilters(paginationOptions.filters);
    if (Object.keys(sort).length === 0) {
      sort.order = 1;
    }

    const skip = (page - 1) * limit;

    const [items, totalItems] = await Promise.all([
      Tier.find(filter).sort(sort).skip(skip).limit(limit),
      Tier.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(totalItems / limit);

    return {
      items,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async updateTier(
    tierId: string,
    updateData: Partial<TierDoc>
  ): Promise<TierDoc | null> {
    const tier = await Tier.findById(tierId);
    if (!tier) {
      return null;
    }

    Object.assign(tier, updateData);
    await tier.save();

    return tier;
  }
}

export default TierRepository;
