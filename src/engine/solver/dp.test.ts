import { describe, expect, it } from 'vitest';
import { CATEGORY_ORDER, type CategoryId, type Dice } from '../types';
import {
  PROPER_KEEP_STATE_COUNT,
  diceToCanonicalIndex,
  keepValuesToIndex,
} from './combinatorics';
import {
  SCORECARD_STATE_COUNT,
  TERMINAL_MASK,
  computeMaskTables,
  evaluateChosenReroll,
  evaluateChosenScore,
  evaluateTurnOptions,
  getBestAction,
  mapKeepValuesToLocks,
  solveValueTable,
} from './dp';
import { PRECOMPUTED_EV_TABLE } from './evTable';

function maskWithOnlyOpen(openCategories: readonly CategoryId[]): number {
  let mask = TERMINAL_MASK;
  for (const category of openCategories) {
    const bit = CATEGORY_ORDER.indexOf(category);
    if (bit < 0) {
      throw new Error(`Unknown category: ${category}`);
    }
    mask &= ~(1 << bit);
  }
  return mask;
}

/**
 * Independent 5-state Markov chain (max matching count 1..5) for single-category chase_off.
 * Enumerates all 6^r ordered outcomes directly without reusing combinatorics.ts.
 */
function computeChaseOffExactEv(): number {
  const maxMatchingCount = (faces: readonly number[]): number => {
    const counts = [0, 0, 0, 0, 0, 0];
    for (const face of faces) {
      counts[face - 1] = (counts[face - 1] ?? 0) + 1;
    }
    return Math.max(...counts);
  };

  const transition: number[][] = Array.from({ length: 6 }, () =>
    Array<number>(6).fill(0),
  );

  for (let m = 1; m <= 5; m++) {
    const rerollCount = 5 - m;
    const totalOutcomes = 6 ** rerollCount;
    const baseKept = Array<number>(m).fill(1);
    const row = transition[m];
    if (row === undefined) {
      throw new Error(`Missing transition row for m=${m}`);
    }

    for (let code = 0; code < totalOutcomes; code++) {
      let rem = code;
      const hand = [...baseKept];
      for (let i = 0; i < rerollCount; i++) {
        hand.push((rem % 6) + 1);
        rem = Math.floor(rem / 6);
      }
      const nextM = maxMatchingCount(hand);
      row[nextM] = (row[nextM] ?? 0) + 1 / totalOutcomes;
    }
  }

  // Initial distribution after roll 1 (5 fresh dice: 6^5 = 7776 outcomes)
  let dist = [0, 0, 0, 0, 0, 0];
  for (let code = 0; code < 7776; code++) {
    let rem = code;
    const hand: number[] = [];
    for (let i = 0; i < 5; i++) {
      hand.push((rem % 6) + 1);
      rem = Math.floor(rem / 6);
    }
    const m = maxMatchingCount(hand);
    dist[m] = (dist[m] ?? 0) + 1 / 7776;
  }

  // Apply 2 optimal reroll transitions (rolls 2 and 3)
  for (let step = 0; step < 2; step++) {
    const nextDist = [0, 0, 0, 0, 0, 0];
    for (let from = 1; from <= 5; from++) {
      const row = transition[from];
      const probFrom = dist[from] ?? 0;
      if (row === undefined) continue;
      for (let to = 1; to <= 5; to++) {
        nextDist[to] = (nextDist[to] ?? 0) + probFrom * (row[to] ?? 0);
      }
    }
    dist = nextDist;
  }

  return (dist[5] ?? 0) * 50;
}

describe('DP Solver (dp.ts & evTable.ts)', () => {
  const runtimeTable = solveValueTable();

  it('has 4,096 states and base case V[4095] === 0', () => {
    expect(runtimeTable.length).toBe(SCORECARD_STATE_COUNT);
    expect(runtimeTable[TERMINAL_MASK]).toBe(0);
  });

  it('matches exact closed-form endgame EV for only aces open (455 / 216)', () => {
    const mask = maskWithOnlyOpen(['aces']);
    const expected = 455 / 216;
    expect(Math.abs((runtimeTable[mask] ?? Number.NaN) - expected)).toBeLessThanOrEqual(1e-12);
  });

  it('satisfies exact symmetry V(only straight) / V(only even_straight) === 4 / 3', () => {
    const straightMask = maskWithOnlyOpen(['straight']);
    const evenStraightMask = maskWithOnlyOpen(['even_straight']);
    const vStraight = runtimeTable[straightMask] ?? 0;
    const vEvenStraight = runtimeTable[evenStraightMask] ?? 0;
    expect(vStraight).toBeGreaterThan(0);
    expect(vEvenStraight).toBeGreaterThan(0);
    expect(Math.abs(vStraight / vEvenStraight - 4 / 3)).toBeLessThanOrEqual(1e-12);
  });

  it('matches independent 5-state Markov chain for only chase_off open', () => {
    const mask = maskWithOnlyOpen(['chase_off']);
    const expected = computeChaseOffExactEv();
    expect(Math.abs((runtimeTable[mask] ?? Number.NaN) - expected)).toBeLessThanOrEqual(1e-12);
  });

  it('keeps [1,2,4,5] over [2,4,5,6] on [1,2,4,5,6] when both straights are open (40 vs 30)', () => {
    const mask = maskWithOnlyOpen(['straight', 'even_straight']);
    const dice: Dice = [1, 2, 4, 5, 6];
    const options = evaluateTurnOptions(mask, dice, 1, runtimeTable);

    const keepLow = options.find(
      (a) => a.type === 'REROLL' && a.keepValues.join(',') === '1,2,4,5',
    );
    const keepHigh = options.find(
      (a) => a.type === 'REROLL' && a.keepValues.join(',') === '2,4,5,6',
    );

    expect(keepLow).toBeDefined();
    expect(keepHigh).toBeDefined();
    expect((keepLow?.ev ?? 0)).toBeGreaterThan(keepHigh?.ev ?? 0);
    expect(options[0]?.type).toBe('REROLL');
    if (options[0]?.type === 'REROLL') {
      expect(options[0].keepValues).toEqual([1, 2, 4, 5]);
    }
  });

  it('never recommends REROLL with 5 locked dice and returns only SCORE at rollsUsed === 3', () => {
    const dice: Dice = [2, 3, 4, 5, 6];
    const mask = 0;

    for (const rollsUsed of [1, 2] as const) {
      const options = evaluateTurnOptions(mask, dice, rollsUsed, runtimeTable);
      expect(options.length).toBeGreaterThan(0);
      for (const action of options) {
        if (action.type === 'REROLL') {
          expect(action.keepValues.length).toBeGreaterThanOrEqual(0);
          expect(action.keepValues.length).toBeLessThanOrEqual(4);
          expect(action.suggestedLocks.some((locked) => !locked)).toBe(true);
        }
        expect(action.evLoss).toBeGreaterThanOrEqual(0);
        expect(Object.is(action.evLoss, -0)).toBe(false);
      }
      expect(options[0]?.evLoss).toBe(0);
    }

    const finalOptions = evaluateTurnOptions(mask, dice, 3, runtimeTable);
    expect(finalOptions.length).toBe(12);
    expect(finalOptions.every((a) => a.type === 'SCORE')).toBe(true);
    for (const action of finalOptions) {
      expect(action.evLoss).toBeGreaterThanOrEqual(0);
      expect(Object.is(action.evLoss, -0)).toBe(false);
    }
  });

  it('computes maskTables consistently with evaluateTurnOptions and getBestAction', () => {
    const mask = maskWithOnlyOpen(['straight', 'even_straight', 'aces']);
    const dice: Dice = [1, 2, 4, 5, 6];
    const tables = computeMaskTables(mask, runtimeTable);
    expect(tables.e0.length).toBe(252);
    expect(tables.k1.length).toBe(PROPER_KEEP_STATE_COUNT);
    expect(tables.k2.length).toBe(PROPER_KEEP_STATE_COUNT);

    const optWithoutCache = evaluateTurnOptions(mask, dice, 1, runtimeTable);
    const optWithCache = evaluateTurnOptions(mask, dice, 1, runtimeTable, tables);
    expect(optWithCache).toEqual(optWithoutCache);

    const best = getBestAction(mask, dice, 1, runtimeTable, tables);
    expect(best).toEqual(optWithoutCache[0]);

    const keepIdx = keepValuesToIndex([1, 2, 4, 5]);
    const handIdx = diceToCanonicalIndex(dice);
    expect(tables.e0[handIdx]).toBeDefined();
    expect(tables.k2[keepIdx]).toBeDefined();
  });

  it('maps keepValues deterministically to lowest-index dice locks', () => {
    const unsorted: Dice = [5, 1, 5, 2, 5];
    expect(mapKeepValuesToLocks(unsorted, [5, 5])).toEqual([
      true,
      false,
      true,
      false,
      false,
    ]);
    expect(mapKeepValuesToLocks(unsorted, [])).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(() => mapKeepValuesToLocks(unsorted, [6])).toThrow();
  });

  it('evaluates chosen reroll and score choices for post-action review', () => {
    const mask = maskWithOnlyOpen(['straight', 'even_straight']);
    const dice: Dice = [1, 2, 4, 5, 6];

    const optimalReroll = evaluateChosenReroll(
      mask,
      dice,
      1,
      [1, 2, 4, 5],
      runtimeTable,
    );
    expect(optimalReroll.evLoss).toBe(0);
    expect(Object.is(optimalReroll.evLoss, -0)).toBe(false);

    const suboptimalReroll = evaluateChosenReroll(
      mask,
      dice,
      1,
      [2, 4, 5, 6],
      runtimeTable,
    );
    expect(suboptimalReroll.evLoss).toBeGreaterThan(0);
    expect(suboptimalReroll.bestAction.type).toBe('REROLL');

    const optimalScore = evaluateChosenScore(
      mask,
      [1, 2, 3, 4, 5],
      3,
      'straight',
      runtimeTable,
    );
    expect(optimalScore.evLoss).toBe(0);
    expect(optimalScore.action.type).toBe('SCORE');

    const suboptimalScore = evaluateChosenScore(
      mask,
      [1, 2, 3, 4, 5],
      3,
      'even_straight',
      runtimeTable,
    );
    const expectedScoreEvLoss =
      40 +
      (runtimeTable[maskWithOnlyOpen(['even_straight'])] ?? 0) -
      (runtimeTable[maskWithOnlyOpen(['straight'])] ?? 0);
    expect(suboptimalScore.evLoss).toBeCloseTo(expectedScoreEvLoss, 12);
  });

  it('throws explicitly on invalid evaluateChosenReroll inputs', () => {
    const mask = maskWithOnlyOpen(['straight', 'even_straight']);
    const dice: Dice = [1, 2, 4, 5, 6];

    expect(() =>
      evaluateChosenReroll(mask, dice, 3, [1, 2, 4, 5], runtimeTable),
    ).toThrow();
    expect(() =>
      evaluateChosenReroll(mask, dice, 1, [1, 2, 4, 5, 6], runtimeTable),
    ).toThrow();
  });

  it('matches PRECOMPUTED_EV_TABLE with zero drift (<= 1e-9) across all 4,096 states', () => {
    expect(PRECOMPUTED_EV_TABLE.length).toBe(SCORECARD_STATE_COUNT);
    expect(PRECOMPUTED_EV_TABLE[TERMINAL_MASK]).toBe(0);

    let maxDiff = 0;
    for (let m = 0; m < SCORECARD_STATE_COUNT; m++) {
      const diff = Math.abs(
        (PRECOMPUTED_EV_TABLE[m] ?? Number.NaN) -
          (runtimeTable[m] ?? Number.NaN),
      );
      if (diff > maxDiff) {
        maxDiff = diff;
      }
    }
    expect(maxDiff).toBeLessThanOrEqual(1e-9);
  });
});
