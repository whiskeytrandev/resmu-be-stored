import { UserDoc } from '../models/user';
import ReferralRepository, {
  ListReferredUsersParams,
} from '../repositories/referral';
import { PaginatedResponse } from '../types';

export interface GetReferredUsersParams {
  referrerId: string;
  paginationOptions: ListReferredUsersParams['paginationOptions'];
  search?: string;
  groupId?: string;
}

export interface GetAllReferredUsersParams {
  referrerId: string;
  search?: string;
  groupId?: string;
}

class ReferralService {
  private referralRepository: ReferralRepository;

  constructor() {
    this.referralRepository = new ReferralRepository();
  }

  async getReferredUsers(
    params: GetReferredUsersParams
  ): Promise<PaginatedResponse<UserDoc>> {
    const { referrerId, paginationOptions, search, groupId } = params;

    return this.referralRepository.listReferredUsers({
      referrerId,
      paginationOptions,
      search,
      groupId,
    });
  }

  async getAllReferredUsers(
    params: GetAllReferredUsersParams
  ): Promise<UserDoc[]> {
    const { referrerId, search, groupId } = params;

    return this.referralRepository.getAllReferredUsers({
      referrerId,
      search,
      groupId,
    });
  }
}

const referralService = new ReferralService();
export default referralService;
