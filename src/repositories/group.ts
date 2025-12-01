import { Group, GroupDoc } from '../models/group';
import { IdLike } from '../types/like';

class GroupRepository {
  constructor() {}

  async findByOwnerId(ownerId: IdLike): Promise<GroupDoc[]> {
    return Group.find({ ownerId }).select('+ownerId');
  }

  async findById(groupId: IdLike): Promise<GroupDoc | null> {
    return Group.findById(groupId);
  }
}

export default GroupRepository;
