import { createInitialGameState, gameReducer } from '../gameReducer';
import { getTotalScore, scorecardToBitmask } from '../scoring';
import type { DieIndex, GameState, RngFn } from '../types';
import {
  computeMaskTables,
  getBestAction,
  type MaskTables,
} from './dp';

export interface MonteCarloOptions {
  readonly games: number;
  readonly seed: number;
  readonly evTable: Float64Array;
}

export interface MonteCarloResult {
  readonly games: number;
  readonly seed: number;
  readonly expectedEv: number;
  readonly mean: number;
  readonly stdDev: number;
  readonly standardError: number;
  readonly zScore: number;
  readonly minScore: number;
  readonly maxScore: number;
  readonly elapsedMs: number;
}

const DIE_INDICES: readonly DieIndex[] = [0, 1, 2, 3, 4];

/**
 * Deterministic 32-bit PRNG (Mulberry32) returning numbers in [0, 1).
 */
export function createMulberry32(seed: number): RngFn {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Runs full 12-turn optimal-policy games strictly through Phase 1 gameReducer
 * to empirically verify DP transition probabilities, value table, and action mapping.
 */
export function runMonteCarloVerification(
  options: MonteCarloOptions,
): MonteCarloResult {
  const { games, seed, evTable } = options;
  if (!Number.isInteger(games) || games <= 0) {
    throw new Error(`Invalid game count: ${games}. Expected positive integer.`);
  }

  const startMs =
    typeof globalThis.performance !== 'undefined'
      ? globalThis.performance.now()
      : Date.now();

  const rng = createMulberry32(seed);
  const maskTableCache = new Map<number, MaskTables>();

  const getCachedMaskTables = (mask: number): MaskTables => {
    const existing = maskTableCache.get(mask);
    if (existing !== undefined) {
      return existing;
    }
    const created = computeMaskTables(mask, evTable);
    maskTableCache.set(mask, created);
    return created;
  };

  let sum = 0;
  let sumSq = 0;
  let minScore = Number.POSITIVE_INFINITY;
  let maxScore = Number.NEGATIVE_INFINITY;

  for (let gameIdx = 0; gameIdx < games; gameIdx++) {
    let state: GameState = createInitialGameState(`mc-${seed}-${gameIdx}`);

    let safetySteps = 0;
    while (state.phase !== 'GAME_OVER') {
      safetySteps++;
      if (safetySteps > 200) {
        throw new Error(
          `Simulation exceeded safety step limit on game ${gameIdx}.`,
        );
      }

      if (state.phase === 'AWAITING_FIRST_ROLL') {
        state = gameReducer(state, { type: 'ROLL_DICE' }, rng);
        continue;
      }

      const mask = scorecardToBitmask(state.scores);
      const action = getBestAction(
        mask,
        state.dice,
        state.rollsUsed,
        evTable,
        getCachedMaskTables(mask),
      );

      if (action.type === 'SCORE') {
        state = gameReducer(
          state,
          { type: 'COMMIT_SCORE', category: action.category },
          rng,
        );
      } else {
        for (const index of DIE_INDICES) {
          const desired = action.suggestedLocks[index];
          if (state.locked[index] !== desired) {
            state = gameReducer(state, { type: 'TOGGLE_LOCK', index }, rng);
          }
        }
        state = gameReducer(state, { type: 'ROLL_DICE' }, rng);
      }
    }

    const totalScore = getTotalScore(state.scores);
    sum += totalScore;
    sumSq += totalScore * totalScore;
    if (totalScore < minScore) {
      minScore = totalScore;
    }
    if (totalScore > maxScore) {
      maxScore = totalScore;
    }
  }

  const endMs =
    typeof globalThis.performance !== 'undefined'
      ? globalThis.performance.now()
      : Date.now();

  const expectedEv = evTable[0] ?? 0;
  const mean = sum / games;
  const variance = Math.max(0, sumSq / games - mean * mean);
  const stdDev = Math.sqrt(variance);
  const standardError = stdDev / Math.sqrt(games);
  const zScore = standardError === 0 ? 0 : (mean - expectedEv) / standardError;

  return {
    games,
    seed,
    expectedEv,
    mean,
    stdDev,
    standardError,
    zScore,
    minScore,
    maxScore,
    elapsedMs: endMs - startMs,
  };
}
