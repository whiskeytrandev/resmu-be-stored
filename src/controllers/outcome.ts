import { Request, Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { AuthenticatedRequest } from '../middlewares/auth';
import { AppError, asyncHandler } from '../middlewares/error-handler';
import {
  CreateOutcomeInput,
  DeleteOutcomeInput,
  ListOutcomesInput,
  UpdateOutcomeInput,
} from '../schemas/outcome';
import outcomeService, {
  CreateOutcomeParams,
  UpdateOutcomeParams,
} from '../services/outcome';
import { ApiResponse } from '../types';
import { extractPaginationOptions } from '../utils/extract';
import { transformOutcome } from '../utils/outcome-transform';

class OutcomeController {
  createOutcome = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.file) {
        throw new AppError('Logo file is required', StatusCode.BAD_REQUEST);
      }

      const body = req.body as CreateOutcomeInput['body'];

      // Get logo file path
      const logoPath = `/${req.file.path.replace(/\\/g, '/')}`;

      const createParams: CreateOutcomeParams = {
        name: body.name,
        logo: logoPath,
      };

      const outcome = await outcomeService.createOutcome(createParams);

      const response: ApiResponse = {
        success: 1,
        data: {
          outcome: transformOutcome(outcome),
        },
      };

      res.status(StatusCode.CREATED).json(response);
    }
  );

  listOutcomes = asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      const query = req.query as unknown as ListOutcomesInput['query'];

      const paginationOptions = extractPaginationOptions(query);
      const search = query.search;

      const result = await outcomeService.listOutcomes({
        paginationOptions,
        search,
      });

      const response: ApiResponse = {
        success: 1,
        data: {
          items: result.items.map(outcome => transformOutcome(outcome)),
          pagination: result.pagination,
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  updateOutcome = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const params = req.params as UpdateOutcomeInput['params'];
      const body = req.body as UpdateOutcomeInput['body'];

      // Get logo file path if uploaded
      let logoPath: string | undefined;
      if (req.file) {
        logoPath = `/${req.file.path.replace(/\\/g, '/')}`;
      }

      const updateParams: UpdateOutcomeParams = {
        outcomeId: params.id,
        name: body.name,
        logo: logoPath,
      };

      const outcome = await outcomeService.updateOutcome(updateParams);

      const response: ApiResponse = {
        success: 1,
        data: {
          outcome: transformOutcome(outcome),
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  deleteOutcome = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const params = req.params as DeleteOutcomeInput['params'];

      await outcomeService.deleteOutcome(params.id);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );
}

export const outcomeController = new OutcomeController();
export default outcomeController;
