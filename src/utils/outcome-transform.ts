import { OutcomeDoc } from '../models/outcome';
import { IdLike } from '../types/like';

export interface TransformedOutcome {
  id: IdLike;
  name: string;
  logo: string;
  createdAt?: Date;
  updatedAt?: Date;
}

type OutcomeLike =
  | OutcomeDoc
  | {
      _id: IdLike;
      name: string;
      logo: string;
      createdAt?: Date;
      updatedAt?: Date;
    };

export function transformOutcome(
  outcome: OutcomeLike,
  options?: {
    includeTimestamps?: boolean;
  }
): TransformedOutcome {
  const { includeTimestamps = false } = options || {};

  const transformed: TransformedOutcome = {
    id: outcome._id,
    name: outcome.name,
    logo: outcome.logo,
  };

  if (includeTimestamps && outcome.createdAt && outcome.updatedAt) {
    transformed.createdAt = outcome.createdAt;
    transformed.updatedAt = outcome.updatedAt;
  }

  return transformed;
}
