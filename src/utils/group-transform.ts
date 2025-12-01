import { GroupDoc } from '../models/group';
import { IdLike } from '../types/like';

export interface TransformedGroup {
  id: IdLike;
  side: string;
  ownerId: IdLike;
  createdAt?: Date;
  updatedAt?: Date;
}

export function transformGroup(
  group: GroupDoc,
  options?: {
    includeTimestamps?: boolean;
  }
): TransformedGroup {
  const { includeTimestamps = false } = options || {};

  const transformed: TransformedGroup = {
    id: group._id,
    side: group.side,
    ownerId: group.ownerId,
  };

  if (includeTimestamps) {
    transformed.createdAt = group.createdAt;
    transformed.updatedAt = group.updatedAt;
  }

  return transformed;
}
