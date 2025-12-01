import { Request, Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { asyncHandler } from '../middlewares/error-handler';
import {
  AssignUserToGroupInput,
  GetReferrerGroupsInput,
} from '../schemas/group';
import groupService, {
  AssignUserToGroupParams,
  GetReferrerGroupsParams,
} from '../services/group';
import { ApiResponse } from '../types';
import { transformGroup } from '../utils/group-transform';

class GroupController {
  getReferrerGroups = asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      const params = req.params as GetReferrerGroupsInput['params'];

      const serviceParams: GetReferrerGroupsParams = {
        referreeId: params.referreeId,
      };

      const groups = await groupService.getReferrerGroups(serviceParams);

      const response: ApiResponse = {
        success: 1,
        data: {
          items: groups.map(group => transformGroup(group)),
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  assignUserToGroup = asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      const params = req.params as AssignUserToGroupInput['params'];
      const body = req.body as AssignUserToGroupInput['body'];

      const serviceParams: AssignUserToGroupParams = {
        userId: params.userId,
        groupId: body.groupId,
      };

      await groupService.assignUserToGroup(serviceParams);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );
}

export const groupController = new GroupController();
export default groupController;
