import mongoose, { Document, Schema } from 'mongoose';

import { IdLike } from '../types/like';

export interface ConfigurationDoc extends Document {
  _id: IdLike;
  insurance: {
    specificRate: number;
    fullCoverageRate: number;
  };
  conversionRate: number;
  createdAt: Date;
  updatedAt: Date;
}

const insuranceSchema = new Schema(
  {
    specificRate: {
      type: Number,
      required: [true, 'Specific insurance rate is required'],
      min: [0, 'Specific insurance rate must be greater than or equal to 0'],
      max: [1, 'Specific insurance rate must be less than or equal to 1'],
      default: 0.1,
    },
    fullCoverageRate: {
      type: Number,
      required: [true, 'Full coverage insurance rate is required'],
      min: [
        0,
        'Full coverage insurance rate must be greater than or equal to 0',
      ],
      max: [1, 'Full coverage insurance rate must be less than or equal to 1'],
      default: 0.2,
    },
  },
  { _id: false }
);

const configurationSchema = new Schema<ConfigurationDoc>(
  {
    insurance: {
      type: insuranceSchema,
      required: [true, 'Insurance configuration is required'],
      default: () => ({
        specificRate: 0.1,
        fullCoverageRate: 0.2,
      }),
    },
    conversionRate: {
      type: Number,
      required: [true, 'Conversion rate is required'],
      min: [0, 'Conversion rate must be greater than or equal to 0'],
      default: 1,
    },
  },
  {
    timestamps: true,
  }
);

export const Configuration = mongoose.model<ConfigurationDoc>(
  'Configuration',
  configurationSchema
);
