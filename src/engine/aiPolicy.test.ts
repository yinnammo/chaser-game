import { describe, expect, it } from 'vitest';
import { chooseAiAction, STANDARD_EV_NOISE } from './aiPolicy';
import {
  computeMaskTables,
  evaluateTurnOptions,
  getBestAction,
  type MaskTables,
} from './solver/dp';
import { PRECOMPUTED_EV_TABLE } from './solver/evTable';
import { createMulberry32 } from './solver/monteCarlo';
import { CATEGORY_ORDER, type Dice, type RngFn } from './types';

function makeFixedRng(values: readonly number[], fallback = 0.5): RngFn {
  let index = 0;
  return () => {
    const value = values[index];
    index += 1;
    return value ?? fallback;
  };
}

function isMaskCategoryFilled(mask: number, category: string): boolean {
  const bitIndex = CATEGORY_ORDER.indexOf(category as (typeof CATEGORY_ORDER)[number]);
  return bitIndex >= 0 && (mask & (1 << bitIndex)) !== 0;
}

describe('aiPolicy', () => {
  it('exports a positive finite STANDARD_EV_NOISE constant', () => {
    expect(Number.isFinite(STANDARD_EV_NOISE)).toBe(true);
    expect(STANDARD_EV_NOISE).toBeGreaterThan(0);
  });

  it('master always matches getBestAction across masks, dice, and rollsUsed', () => {
    const cases: readonly { mask: number; dice: Dice; rollsUsed: 1 | 2 | 3 }[] = [
      { mask: 0, dice: [1, 2, 3, 4, 5], rollsUsed: 1 },
      { mask: 0, dice: [6, 6, 3, 2, 1], rollsUsed: 1 },
      { mask: 0b0000_0000_0111, dice: [5, 5, 5, 2, 2], rollsUsed: 2 },
      { mask: 0b0000_1111_1111, dice: [4, 4, 1, 2, 3], rollsUsed: 2 },
      { mask: 0b0111_1111_1111, dice: [1, 1, 2, 3, 4], rollsUsed: 3 },
      { mask: 0b1010_1010_1010, dice: [2, 3, 4, 5, 6], rollsUsed: 3 },
    ];

    const rng = createMulberry32(42);
    for (const c of cases) {
      const tables = computeMaskTables(c.mask, PRECOMPUTED_EV_TABLE);
      const expected = getBestAction(c.mask, c.dice, c.rollsUsed, PRECOMPUTED_EV_TABLE, tables);
      const actual = chooseAiAction(
        'master',
        c.mask,
        c.dice,
        c.rollsUsed,
        PRECOMPUTED_EV_TABLE,
        rng,
        tables,
      );
      expect(actual).toEqual(expected);
    }
  });

  it('standard breaks ties deterministically by original option rank when noise is zero', () => {
    const mask = 0;
    const dice: Dice = [6, 6, 3, 2, 1];
    const rollsUsed: 1 | 2 | 3 = 1;
    const tables = computeMaskTables(mask, PRECOMPUTED_EV_TABLE);
    const expected = getBestAction(mask, dice, rollsUsed, PRECOMPUTED_EV_TABLE, tables);

    // rng() === 0.5 produces (0.5 * 2 - 1) * STANDARD_EV_NOISE === 0 for every candidate.
    const actual = chooseAiAction(
      'standard',
      mask,
      dice,
      rollsUsed,
      PRECOMPUTED_EV_TABLE,
      () => 0.5,
      tables,
    );

    expect(actual).toEqual(expected);
  });

  it('standard applies bounded symmetric noise and selects boosted candidate when within 2 * STANDARD_EV_NOISE', () => {
    const mask = 0;
    const dice: Dice = [6, 6, 3, 2, 1];
    const rollsUsed: 1 | 2 | 3 = 1;
    const tables = computeMaskTables(mask, PRECOMPUTED_EV_TABLE);
    const options = evaluateTurnOptions(mask, dice, rollsUsed, PRECOMPUTED_EV_TABLE, tables);
    const targetIndex = options.findIndex(
      (opt, idx) => idx > 0 && opt.evLoss > 0 && opt.evLoss < 2 * STANDARD_EV_NOISE * 0.9,
    );
    expect(targetIndex).toBeGreaterThan(0);

    // Penalize option 0 maximally (rng=0 -> -noise), boost targetIndex maximally (rng=1 -> +noise), neutralize rest (0.5 -> 0).
    const values = options.map((_, idx) => {
      if (idx === 0) return 0;
      if (idx === targetIndex) return 1;
      return 0.5;
    });
    const actual = chooseAiAction(
      'standard',
      mask,
      dice,
      rollsUsed,
      PRECOMPUTED_EV_TABLE,
      makeFixedRng(values),
      tables,
    );
    expect(actual).toEqual(options[targetIndex]);
  });

  it('standard never returns a 5-locked REROLL or an already-filled SCORE across seeded trials', () => {
    const rng = createMulberry32(2026);
    const cache = new Map<number, MaskTables>();
    const getTables = (mask: number): MaskTables => {
      const existing = cache.get(mask);
      if (existing !== undefined) return existing;
      const created = computeMaskTables(mask, PRECOMPUTED_EV_TABLE);
      cache.set(mask, created);
      return created;
    };

    const masks = [0, 0b0000_0000_0111, 0b0011_1100_0011, 0b1111_1111_1110];
    for (const mask of masks) {
      const tables = getTables(mask);
      for (let i = 0; i < 60; i++) {
        const dice: Dice = [
          (Math.floor(rng() * 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6,
          (Math.floor(rng() * 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6,
          (Math.floor(rng() * 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6,
          (Math.floor(rng() * 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6,
          (Math.floor(rng() * 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6,
        ];
        const rollsUsed = ((i % 3) + 1) as 1 | 2 | 3;
        const action = chooseAiAction(
          'standard',
          mask,
          dice,
          rollsUsed,
          PRECOMPUTED_EV_TABLE,
          rng,
          tables,
        );

        if (rollsUsed === 3) {
          expect(action.type).toBe('SCORE');
        }
        if (action.type === 'REROLL') {
          expect(action.keepValues.length).toBeLessThan(5);
          expect(action.suggestedLocks.filter(Boolean).length).toBe(action.keepValues.length);
        } else {
          expect(isMaskCategoryFilled(mask, action.category)).toBe(false);
        }
      }
    }
  });
});
