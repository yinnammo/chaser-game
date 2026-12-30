import {
  evaluateTurnOptions,
  getBestAction,
  type MaskTables,
  type TurnAction,
} from './solver/dp';
import type { Dice, RngFn } from './types';

export type AiDifficulty = 'standard' | 'master';

/**
 * Symmetric uniform EV perturbation half-width for 'standard' AI.
 * Calibrated empirically via 2,000-game seeded simulation against Master (~174.56).
 */
export const STANDARD_EV_NOISE = 4.5;

export function chooseAiAction(
  difficulty: AiDifficulty,
  mask: number,
  dice: Dice,
  rollsUsed: 1 | 2 | 3,
  evTable: Float64Array,
  rng: RngFn = Math.random,
  maskTables?: MaskTables,
): TurnAction {
  if (difficulty === 'master') {
    return getBestAction(mask, dice, rollsUsed, evTable, maskTables);
  }

  const options = evaluateTurnOptions(mask, dice, rollsUsed, evTable, maskTables);
  const first = options[0];
  if (first === undefined) {
    throw new Error(`No legal AI actions available for mask ${mask}.`);
  }

  let bestOption = first;
  let bestScore = first.ev + (rng() * 2 - 1) * STANDARD_EV_NOISE;

  for (let i = 1; i < options.length; i++) {
    const candidate = options[i];
    if (candidate === undefined) {
      continue;
    }
    const perturbedScore = candidate.ev + (rng() * 2 - 1) * STANDARD_EV_NOISE;
    // Strict '>' preserves original deterministic option-rank ordering on ties.
    if (perturbedScore > bestScore) {
      bestScore = perturbedScore;
      bestOption = candidate;
    }
  }

  return bestOption;
}
