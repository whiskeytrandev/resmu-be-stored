import mongoose from 'mongoose';

import { Match } from '../models/match';
import { Outcome, OutcomeDoc } from '../models/outcome';
import { PaginatedResponse, PaginationOptions } from '../types';
import { combineFilters, extractSortFromFilters } from '../utils/sort';

export interface ListOutcomesParams {
  paginationOptions: PaginationOptions;
  search?: string;
}

class OutcomeRepository {
  constructor() {}

  async findById(outcomeId: string): Promise<OutcomeDoc | null> {
    return Outcome.findById(outcomeId);
  }

  async createOutcome(outcomeData: {
    name: string;
    logo: string;
  }): Promise<OutcomeDoc> {
    const outcome = new Outcome(outcomeData);
    await outcome.save();
    return outcome;
  }

  async listOutcomes(
    params: ListOutcomesParams
  ): Promise<PaginatedResponse<OutcomeDoc>> {
    const { paginationOptions, search } = params;
    const { page, limit } = paginationOptions;

    let filter: Record<string, unknown> = {};

    if (search && search.trim().length > 0) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { logo: { $regex: search, $options: 'i' } },
      ];
    }

    filter = combineFilters(filter, paginationOptions);

    const sort = extractSortFromFilters(paginationOptions.filters);
    if (Object.keys(sort).length === 0) {
      sort.createdAt = -1;
    }

    const skip = (page - 1) * limit;

    const [items, totalItems] = await Promise.all([
      Outcome.find(filter).sort(sort).skip(skip).limit(limit),
      Outcome.countDocuments(filter),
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

  async updateOutcome(
    outcomeId: string,
    updateData: Partial<OutcomeDoc>
  ): Promise<OutcomeDoc | null> {
    const outcome = await Outcome.findById(outcomeId);
    if (!outcome) {
      return null;
    }

    if (updateData.name !== undefined && updateData.name !== outcome.name) {
      outcome.name = updateData.name;
    }

    if (updateData.logo !== undefined) {
      outcome.logo = updateData.logo;
    }

    await outcome.save();
    return outcome;
  }

  async checkIfUsedInMatch(outcomeId: string): Promise<boolean> {
    const outcomeObjectId = new mongoose.Types.ObjectId(outcomeId);
    const matchUsingOutcome = await Match.findOne({
      outcomes: {
        $elemMatch: {
          _id: outcomeObjectId,
        },
      },
    });

    return !!matchUsingOutcome;
  }

  async deleteOutcome(outcomeId: string): Promise<void> {
    await Outcome.findByIdAndDelete(outcomeId);
  }
}

export default OutcomeRepository;
