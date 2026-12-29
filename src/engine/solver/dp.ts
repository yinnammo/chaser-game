import {
  CATEGORY_ORDER,
  type CategoryId,
  type Dice,
  type DiceLocks,
  type DieValue,
} from '../types';
import {
  CANONICAL_HAND_COUNT,
  CATEGORY_COUNT,
  EMPTY_KEEP_INDEX,
  HAND_PROPER_KEEP_GRAPH,
  KEEP_STATES,
  PROPER_KEEP_STATE_COUNT,
  SCORE_MATRIX,
  TRANSITION_GRAPH,
  diceToCanonicalIndex,
  keepValuesToIndex,
} from './combinatorics';

export const SCORECARD_STATE_COUNT = 1 << CATEGORY_COUNT; // 4096
export const TERMINAL_MASK = SCORECARD_STATE_COUNT - 1; // 4095

const EV_QUANTIZE_SCALE = 1e12;
const EV_LOSS_EPSILON = 1e-12;

export interface RerollAction {
  readonly type: 'REROLL';
  readonly keepValues: readonly DieValue[];
  readonly suggestedLocks: DiceLocks;
  readonly ev: number;
  readonly evLoss: number;
}

export interface ScoreAction {
  readonly type: 'SCORE';
  readonly category: CategoryId;
  readonly immediateScore: number;
  readonly ev: number;
  readonly evLoss: number;
}

export type TurnAction = RerollAction | ScoreAction;

export interface ActionEvaluation {
  readonly action: TurnAction;
  readonly ev: number;
  readonly evLoss: number;
  readonly bestAction: TurnAction;
  readonly bestEv: number;
}

export interface MaskTables {
  readonly e0: Float64Array;
  readonly k1: Float64Array;
  readonly k2: Float64Array;
}

const CATEGORY_INDEX_MAP: Readonly<Record<CategoryId, number>> = {
  chase_off: 0,
  straight: 1,
  even_straight: 2,
  four_dice: 3,
  full_house: 4,
  choice: 5,
  six_beans: 6,
  five_beans: 7,
  four_beans: 8,
  three_beans: 9,
  two_beans: 10,
  aces: 11,
};

function assertValidMask(mask: number): void {
  if (!Number.isInteger(mask) || mask < 0 || mask > TERMINAL_MASK) {
    throw new Error(
      `Invalid scorecard bitmask: ${mask}. Expected integer in 0..${TERMINAL_MASK}.`,
    );
  }
}

function assertValidEvTable(evTable: Float64Array): void {
  if (evTable.length !== SCORECARD_STATE_COUNT) {
    throw new Error(
      `Invalid EV table length: ${evTable.length}. Expected ${SCORECARD_STATE_COUNT}.`,
    );
  }
}

function popcount12(mask: number): number {
  let count = 0;
  let m = mask;
  while (m !== 0) {
    m &= m - 1;
    count++;
  }
  return count;
}

function normalizeEvLoss(bestEv: number, ev: number): number {
  const raw = bestEv - ev;
  return raw <= EV_LOSS_EPSILON ? 0 : raw;
}

function quantizeEv(ev: number): number {
  return Math.round(ev * EV_QUANTIZE_SCALE);
}

function compareTurnActions(a: TurnAction, b: TurnAction): number {
  const evDiff = quantizeEv(b.ev) - quantizeEv(a.ev);
  if (evDiff !== 0) {
    return evDiff;
  }
  if (a.type !== b.type) {
    return a.type === 'SCORE' ? -1 : 1;
  }
  if (a.type === 'SCORE' && b.type === 'SCORE') {
    return CATEGORY_INDEX_MAP[a.category] - CATEGORY_INDEX_MAP[b.category];
  }
  if (a.type === 'REROLL' && b.type === 'REROLL') {
    const lengthDiff = b.keepValues.length - a.keepValues.length;
    if (lengthDiff !== 0) {
      return lengthDiff;
    }
    return keepValuesToIndex(a.keepValues) - keepValuesToIndex(b.keepValues);
  }
  return 0;
}

function fillE0(mask: number, evTable: Float64Array, e0: Float64Array): void {
  for (let d = 0; d < CANONICAL_HAND_COUNT; d++) {
    const rowOffset = d * CATEGORY_COUNT;
    let best = Number.NEGATIVE_INFINITY;
    for (let c = 0; c < CATEGORY_COUNT; c++) {
      const bit = 1 << c;
      if ((mask & bit) !== 0) {
        continue;
      }
      const immediate = SCORE_MATRIX[rowOffset + c] ?? 0;
      const nextValue = evTable[mask | bit] ?? 0;
      const total = immediate + nextValue;
      if (total > best) {
        best = total;
      }
    }
    e0[d] = best;
  }
}

function fillKeepEv(sourceHandEv: Float64Array, targetKeepEv: Float64Array): void {
  const { offsets, targetHandIndices, probabilities } = TRANSITION_GRAPH;
  for (let k = 0; k < PROPER_KEEP_STATE_COUNT; k++) {
    const start = offsets[k] ?? 0;
    const end = offsets[k + 1] ?? 0;
    let sum = 0;
    for (let e = start; e < end; e++) {
      const d = targetHandIndices[e] ?? 0;
      sum += (probabilities[e] ?? 0) * (sourceHandEv[d] ?? 0);
    }
    targetKeepEv[k] = sum;
  }
}

function fillHandEvFromKeep(
  prevHandEv: Float64Array,
  keepEv: Float64Array,
  nextHandEv: Float64Array,
): void {
  const { offsets, keepIndices } = HAND_PROPER_KEEP_GRAPH;
  for (let d = 0; d < CANONICAL_HAND_COUNT; d++) {
    let best = prevHandEv[d] ?? 0;
    const start = offsets[d] ?? 0;
    const end = offsets[d + 1] ?? 0;
    for (let i = start; i < end; i++) {
      const k = keepIndices[i] ?? 0;
      const ev = keepEv[k] ?? 0;
      if (ev > best) {
        best = ev;
      }
    }
    nextHandEv[d] = best;
  }
}

/**
 * Computes E0 (252), K1 (210), and K2 (210) tables for a single open scorecard mask.
 * Suitable for caching per mask inside batch simulations (e.g. Monte Carlo).
 */
export function computeMaskTables(
  mask: number,
  evTable: Float64Array,
): MaskTables {
  assertValidMask(mask);
  assertValidEvTable(evTable);
  if (mask === TERMINAL_MASK) {
    throw new Error('Cannot compute turn tables for terminal mask 4095.');
  }

  const e0 = new Float64Array(CANONICAL_HAND_COUNT);
  const k1 = new Float64Array(PROPER_KEEP_STATE_COUNT);
  const e1 = new Float64Array(CANONICAL_HAND_COUNT);
  const k2 = new Float64Array(PROPER_KEEP_STATE_COUNT);

  fillE0(mask, evTable, e0);
  fillKeepEv(e0, k1);
  fillHandEvFromKeep(e0, k1, e1);
  fillKeepEv(e1, k2);

  return { e0, k1, k2 };
}

/**
 * Exact backward-induction DP solver over all 4,096 scorecard bitmasks.
 * Returns Float64Array V where V[mask] is the exact expected remaining score
 * starting before the first roll of the turn (rollsUsed === 0).
 */
export function solveValueTable(): Float64Array {
  const evTable = new Float64Array(SCORECARD_STATE_COUNT);
  evTable[TERMINAL_MASK] = 0;

  const masksByPopcount: number[][] = Array.from(
    { length: CATEGORY_COUNT },
    () => [],
  );
  for (let mask = 0; mask < TERMINAL_MASK; mask++) {
    const bucket = masksByPopcount[popcount12(mask)];
    if (bucket !== undefined) {
      bucket.push(mask);
    }
  }

  // Reusable scratch buffers to keep allocations minimal across 4,095 states.
  const e0 = new Float64Array(CANONICAL_HAND_COUNT);
  const k1 = new Float64Array(PROPER_KEEP_STATE_COUNT);
  const e1 = new Float64Array(CANONICAL_HAND_COUNT);
  const k2 = new Float64Array(PROPER_KEEP_STATE_COUNT);
  const e2 = new Float64Array(CANONICAL_HAND_COUNT);

  const emptyStart = TRANSITION_GRAPH.offsets[EMPTY_KEEP_INDEX] ?? 0;
  const emptyEnd = TRANSITION_GRAPH.offsets[EMPTY_KEEP_INDEX + 1] ?? 0;

  for (let filled = CATEGORY_COUNT - 1; filled >= 0; filled--) {
    const masks = masksByPopcount[filled];
    if (masks === undefined) {
      continue;
    }
    for (let i = 0; i < masks.length; i++) {
      const mask = masks[i];
      if (mask === undefined) {
        continue;
      }
      fillE0(mask, evTable, e0);
      fillKeepEv(e0, k1);
      fillHandEvFromKeep(e0, k1, e1);
      fillKeepEv(e1, k2);
      fillHandEvFromKeep(e1, k2, e2);

      let expectedValue = 0;
      for (let e = emptyStart; e < emptyEnd; e++) {
        const d = TRANSITION_GRAPH.targetHandIndices[e] ?? 0;
        expectedValue += (TRANSITION_GRAPH.probabilities[e] ?? 0) * (e2[d] ?? 0);
      }
      evTable[mask] = expectedValue;
    }
  }

  return evTable;
}

/**
 * Deterministically maps a canonical keep multiset onto concrete unsorted dice
 * by locking matching face values from the lowest die index (0..4).
 */
export function mapKeepValuesToLocks(
  dice: Dice,
  keepValues: readonly DieValue[],
): DiceLocks {
  if (keepValues.length > 5) {
    throw new Error(
      `Keep values length cannot exceed 5, received ${keepValues.length}.`,
    );
  }

  const remaining: [number, number, number, number, number, number] = [
    0, 0, 0, 0, 0, 0,
  ];
  for (let i = 0; i < keepValues.length; i++) {
    const value = keepValues[i];
    if (value === undefined) {
      throw new Error(`Invalid keep value at index ${i}.`);
    }
    remaining[value - 1] = (remaining[value - 1] ?? 0) + 1;
  }

  const locks: [boolean, boolean, boolean, boolean, boolean] = [
    false,
    false,
    false,
    false,
    false,
  ];
  let matched = 0;

  for (let i = 0; i < 5; i++) {
    const die = dice[i];
    if (die === undefined) {
      throw new Error(`Invalid die at index ${i}.`);
    }
    const needed = remaining[die - 1] ?? 0;
    if (needed > 0) {
      locks[i] = true;
      remaining[die - 1] = needed - 1;
      matched++;
    }
  }

  if (matched !== keepValues.length) {
    throw new Error(
      `Keep values [${keepValues.join(',')}] are not a sub-multiset of dice [${dice.join(',')}].`,
    );
  }

  return locks;
}

/**
 * Evaluates all legal actions (SCORE for unfilled categories; proper-keep REROLL
 * actions of size 0..4 when rollsUsed < 3), sorted deterministically by EV descending.
 */
export function evaluateTurnOptions(
  mask: number,
  dice: Dice,
  rollsUsed: 1 | 2 | 3,
  evTable: Float64Array,
  maskTables?: MaskTables,
): readonly TurnAction[] {
  assertValidMask(mask);
  assertValidEvTable(evTable);
  if (mask === TERMINAL_MASK) {
    throw new Error('Cannot evaluate turn options for terminal mask 4095.');
  }

  const handIndex = diceToCanonicalIndex(dice);
  const rowOffset = handIndex * CATEGORY_COUNT;
  const rawActions: TurnAction[] = [];

  for (let c = 0; c < CATEGORY_COUNT; c++) {
    const bit = 1 << c;
    if ((mask & bit) !== 0) {
      continue;
    }
    const category = CATEGORY_ORDER[c];
    if (category === undefined) {
      continue;
    }
    const immediateScore = SCORE_MATRIX[rowOffset + c] ?? 0;
    const ev = immediateScore + (evTable[mask | bit] ?? 0);
    rawActions.push({
      type: 'SCORE',
      category,
      immediateScore,
      ev,
      evLoss: 0,
    });
  }

  if (rollsUsed < 3) {
    const tables = maskTables ?? computeMaskTables(mask, evTable);
    const keepEvTable = rollsUsed === 1 ? tables.k2 : tables.k1;
    const start = HAND_PROPER_KEEP_GRAPH.offsets[handIndex] ?? 0;
    const end = HAND_PROPER_KEEP_GRAPH.offsets[handIndex + 1] ?? 0;

    for (let i = start; i < end; i++) {
      const keepIndex = HAND_PROPER_KEEP_GRAPH.keepIndices[i] ?? 0;
      const keepValues = KEEP_STATES[keepIndex];
      if (keepValues === undefined) {
        throw new Error(`Missing keep state for index ${keepIndex}.`);
      }
      const ev = keepEvTable[keepIndex] ?? 0;
      rawActions.push({
        type: 'REROLL',
        keepValues,
        suggestedLocks: mapKeepValuesToLocks(dice, keepValues),
        ev,
        evLoss: 0,
      });
    }
  }

  rawActions.sort(compareTurnActions);

  const bestEv = rawActions[0]?.ev ?? 0;
  return rawActions.map((action) => ({
    ...action,
    evLoss: normalizeEvLoss(bestEv, action.ev),
  }));
}

export function getBestAction(
  mask: number,
  dice: Dice,
  rollsUsed: 1 | 2 | 3,
  evTable: Float64Array,
  maskTables?: MaskTables,
): TurnAction {
  const options = evaluateTurnOptions(mask, dice, rollsUsed, evTable, maskTables);
  const best = options[0];
  if (best === undefined) {
    throw new Error(`No legal actions available for mask ${mask}.`);
  }
  return best;
}

/**
 * Evaluates a player's chosen reroll keep multiset against the optimal action
 * (for Slice 2-3 Post-Action Review).
 */
export function evaluateChosenReroll(
  mask: number,
  dice: Dice,
  rollsUsed: 1 | 2 | 3,
  keepValues: readonly DieValue[],
  evTable: Float64Array,
  maskTables?: MaskTables,
): ActionEvaluation {
  if (rollsUsed === 3) {
    throw new Error('Cannot evaluate a reroll action when rollsUsed === 3.');
  }
  if (keepValues.length >= 5) {
    throw new Error(
      `Cannot reroll with ${keepValues.length} kept dice. Keep length must be in 0..4.`,
    );
  }
  // Validate sub-multiset alignment early before searching options.
  mapKeepValuesToLocks(dice, keepValues);

  const options = evaluateTurnOptions(mask, dice, rollsUsed, evTable, maskTables);
  const bestAction = options[0];
  if (bestAction === undefined) {
    throw new Error(`No legal actions available for mask ${mask}.`);
  }

  const targetKeepIndex = keepValuesToIndex(keepValues);
  const chosen = options.find(
    (action) =>
      action.type === 'REROLL' &&
      keepValuesToIndex(action.keepValues) === targetKeepIndex,
  );
  if (chosen === undefined) {
    throw new Error(
      `Chosen keep values [${keepValues.join(',')}] are not legal for dice [${dice.join(',')}].`,
    );
  }

  return {
    action: chosen,
    ev: chosen.ev,
    evLoss: chosen.evLoss,
    bestAction,
    bestEv: bestAction.ev,
  };
}

/**
 * Evaluates a player's chosen score category against the optimal action
 * (for Slice 2-3 Post-Action Review).
 */
export function evaluateChosenScore(
  mask: number,
  dice: Dice,
  rollsUsed: 1 | 2 | 3,
  category: CategoryId,
  evTable: Float64Array,
  maskTables?: MaskTables,
): ActionEvaluation {
  const options = evaluateTurnOptions(mask, dice, rollsUsed, evTable, maskTables);
  const bestAction = options[0];
  if (bestAction === undefined) {
    throw new Error(`No legal actions available for mask ${mask}.`);
  }

  const chosen = options.find(
    (action) => action.type === 'SCORE' && action.category === category,
  );
  if (chosen === undefined) {
    throw new Error(
      `Category '${category}' is already filled for mask ${mask}.`,
    );
  }

  return {
    action: chosen,
    ev: chosen.ev,
    evLoss: chosen.evLoss,
    bestAction,
    bestEv: bestAction.ev,
  };
}
