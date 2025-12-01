import { Configuration, ConfigurationDoc } from '../models/configuration';

class ConfigurationRepository {
  constructor() {}

  async getConfiguration(): Promise<ConfigurationDoc | null> {
    return Configuration.findOne().sort({ createdAt: -1 });
  }

  async getOrCreateConfiguration(): Promise<ConfigurationDoc> {
    let config = await this.getConfiguration();

    if (!config) {
      config = new Configuration({
        insurance: {
          specificRate: 0.1,
          fullCoverageRate: 0.2,
        },
        conversionRate: 1,
        referralCommission: {
          hourlyPerReferree: 0,
          specificInsurance: 0,
          fullCoverageInsurance: 0,
          bothInsurance: 0,
          dailyLimit: 0,
        },
      });
      await config.save();
    }

    return config;
  }

  async updateConfiguration(
    updateData: Partial<ConfigurationDoc>
  ): Promise<ConfigurationDoc> {
    let config = await this.getConfiguration();

    if (!config) {
      config = new Configuration({
        insurance: {
          specificRate: 0.1,
          fullCoverageRate: 0.2,
        },
        conversionRate: 1,
        referralCommission: {
          hourlyPerReferree: 0,
          specificInsurance: 0,
          fullCoverageInsurance: 0,
          bothInsurance: 0,
          dailyLimit: 0,
        },
        ...updateData,
      });
      await config.save();
    } else {
      Object.assign(config, updateData);
      await config.save();
    }

    return config;
  }
}

export default ConfigurationRepository;
