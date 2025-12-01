import { ClientSession } from 'mongoose';
import mongoose from 'mongoose';

import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares/error-handler';
import { Group, GroupDoc, GroupSide } from '../models/group';
import { Referral } from '../models/referral';
import GroupRepository from '../repositories/group';
import UserRepository from '../repositories/user';
import { IdLike } from '../types/like';
import {
  TransactionContext,
  TransactionWrapper,
} from '../utils/transaction-wrapper';

export interface GetReferrerGroupsParams {
  referreeId: IdLike;
}

export interface AssignUserToGroupParams {
  userId: IdLike;
  groupId: IdLike;
}

export class GroupService {
  private groupRepository: GroupRepository;
  private userRepository: UserRepository;

  constructor() {
    this.groupRepository = new GroupRepository();
    this.userRepository = new UserRepository();
  }

  async createUserGroups(
    userId: IdLike,
    session?: ClientSession
  ): Promise<void> {
    const createGroups = async (s: ClientSession) => {
      const leftGroup = new Group({
        side: GroupSide.LEFT,
        ownerId: userId,
      });
      const rightGroup = new Group({
        side: GroupSide.RIGHT,
        ownerId: userId,
      });

      // Execute all operations within the same transaction
      await Promise.all([
        leftGroup.save({ session: s }),
        rightGroup.save({ session: s }),
      ]);
    };

    if (session) {
      // Use provided session (already in a transaction)
      await createGroups(session);
    } else {
      // Create new transaction
      await TransactionWrapper.withTransaction(
        async (context: TransactionContext) => {
          await createGroups(context.session);
        }
      );
    }
  }

  async getReferrerGroups(
    params: GetReferrerGroupsParams
  ): Promise<GroupDoc[]> {
    const { referreeId } = params;

    const referreeObjectId =
      typeof referreeId === 'string'
        ? new mongoose.Types.ObjectId(referreeId)
        : referreeId;

    const result = await Referral.aggregate([
      {
        $match: {
          referreeId: referreeObjectId,
        },
      },
      {
        $lookup: {
          from: 'groups',
          localField: 'referrerId',
          foreignField: 'ownerId',
          as: 'groups',
        },
      },
      {
        $unwind: {
          path: '$groups',
          preserveNullAndEmptyArrays: false,
        },
      },
      {
        $replaceRoot: {
          newRoot: '$groups',
        },
      },
    ]);

    if (result.length === 0) {
      throw new AppError(
        'No referral groups found for this user',
        StatusCode.NOT_FOUND
      );
    }

    return result as GroupDoc[];
  }

  async assignUserToGroup(params: AssignUserToGroupParams): Promise<void> {
    const { userId, groupId } = params;

    const userIdString =
      typeof userId === 'string' ? userId : userId.toString();
    const groupIdObjectId =
      typeof groupId === 'string'
        ? new mongoose.Types.ObjectId(groupId)
        : groupId;

    const [user, group] = await Promise.all([
      this.userRepository.findById(userIdString),
      this.groupRepository.findById(groupIdObjectId),
    ]);

    if (!user) {
      throw new AppError('User not found', StatusCode.NOT_FOUND);
    }

    if (!group) {
      throw new AppError('Group not found', StatusCode.NOT_FOUND);
    }

    await this.userRepository.updateGroupId(userIdString, groupIdObjectId);
  }
}

const groupService = new GroupService();
export default groupService;
