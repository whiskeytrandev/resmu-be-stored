import { Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { AuthenticatedRequest } from '../middlewares/auth';
import { asyncHandler } from '../middlewares/error-handler';
import { UpdateConfigurationInput } from '../schemas/configuration';
import configurationService, {
  UpdateConfigurationParams,
} from '../services/configuration';
import { ApiResponse } from '../types';

class ConfigurationController {
  getConfiguration = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const configuration = await configurationService.getConfiguration();

      const response: ApiResponse = {
        success: 1,
        data: {
          configuration: {
            id: configuration._id,
            insurance: {
              specificRate: configuration.insurance.specificRate,
              fullCoverageRate: configuration.insurance.fullCoverageRate,
            },
            conversionRate: configuration.conversionRate,
            createdAt: configuration.createdAt,
            updatedAt: configuration.updatedAt,
          },
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  updateConfiguration = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const body = req.body as UpdateConfigurationInput['body'];

      const updateParams: UpdateConfigurationParams = {
        insurance: body.insurance,
        conversionRate: body.conversionRate,
      };

      await configurationService.updateConfiguration(updateParams);

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );
}

export const configurationController = new ConfigurationController();
export default configurationController;
