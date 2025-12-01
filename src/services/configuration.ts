import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares/error-handler';
import { ConfigurationDoc } from '../models/configuration';
import ConfigurationRepository from '../repositories/configuration';

export interface UpdateConfigurationParams {
  insurance?: {
    specificRate?: number;
    fullCoverageRate?: number;
  };
  conversionRate?: number;
}

class ConfigurationService {
  private configurationRepository: ConfigurationRepository;

  constructor() {
    this.configurationRepository = new ConfigurationRepository();
  }

  async getConfiguration(): Promise<ConfigurationDoc> {
    return this.configurationRepository.getOrCreateConfiguration();
  }

  async updateConfiguration(
    params: UpdateConfigurationParams
  ): Promise<ConfigurationDoc> {
    const { insurance, conversionRate } = params;

    if (insurance) {
      if (
        insurance.specificRate !== undefined &&
        (insurance.specificRate < 0 || insurance.specificRate > 1)
      ) {
        throw new AppError(
          'Specific insurance rate must be between 0 and 1',
          StatusCode.BAD_REQUEST
        );
      }

      if (
        insurance.fullCoverageRate !== undefined &&
        (insurance.fullCoverageRate < 0 || insurance.fullCoverageRate > 1)
      ) {
        throw new AppError(
          'Full coverage insurance rate must be between 0 and 1',
          StatusCode.BAD_REQUEST
        );
      }
    }

    if (conversionRate !== undefined && conversionRate < 0) {
      throw new AppError(
        'Conversion rate must be greater than or equal to 0',
        StatusCode.BAD_REQUEST
      );
    }

    const updateData: Partial<ConfigurationDoc> = {};

    if (insurance) {
      const currentConfig =
        await this.configurationRepository.getOrCreateConfiguration();
      updateData.insurance = {
        specificRate:
          insurance.specificRate ?? currentConfig.insurance.specificRate,
        fullCoverageRate:
          insurance.fullCoverageRate ??
          currentConfig.insurance.fullCoverageRate,
      };
    }

    if (conversionRate !== undefined) {
      updateData.conversionRate = conversionRate;
    }

    return this.configurationRepository.updateConfiguration(updateData);
  }
}

const configurationService = new ConfigurationService();
export default configurationService;
