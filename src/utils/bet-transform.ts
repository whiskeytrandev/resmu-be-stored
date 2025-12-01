import {
  BetDetail,
  BetDetailResult,
  BetDoc,
  BetInsurance,
} from '../models/bet';
import { OutcomeDoc } from '../models/outcome';
import { IdLike } from '../types/like';
import { TransformedOutcome, transformOutcome } from './outcome-transform';

type OutcomeLike = OutcomeDoc | Pick<OutcomeDoc, '_id' | 'name' | 'logo'>;

export interface TransformedBetDetailResult {
  outcomeId: IdLike;
  score: number;
  outcome?: TransformedOutcome;
}

export interface TransformedBetDetail {
  matchId: IdLike;
  result: TransformedBetDetailResult[];
}

export interface TransformedBet {
  id: IdLike;
  userId: IdLike;
  details: TransformedBetDetail[];
  amount: number;
  reward: number;
  status: string;
  insurance?: BetInsurance;
  createdAt?: Date;
  updatedAt?: Date;
}

export function transformBet(
  bet: BetDoc,
  options?: {
    includeTimestamps?: boolean;
    outcomes?: Map<string, OutcomeLike>;
  }
): TransformedBet {
  const { includeTimestamps = false, outcomes } = options || {};

  const transformed: TransformedBet = {
    id: bet._id,
    userId: bet.userId,
    details: bet.details.map((detail: BetDetail) => ({
      matchId: detail.matchId,
      result: detail.result.map((result: BetDetailResult) => {
        const transformedResult: TransformedBetDetailResult = {
          outcomeId: result.outcomeId,
          score: result.score,
        };

        if (outcomes) {
          const outcome = outcomes.get(result.outcomeId.toString());
          if (outcome) {
            transformedResult.outcome = transformOutcome(outcome);
          }
        }

        return transformedResult;
      }),
    })),
    amount: bet.amount,
    reward: bet.reward,
    status: bet.status,
    insurance: bet.insurance,
  };

  if (includeTimestamps) {
    transformed.createdAt = bet.createdAt;
    transformed.updatedAt = bet.updatedAt;
  }

  return transformed;
}
