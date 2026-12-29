import { scoreCategory } from '../scoring';
import { CATEGORY_ORDER, type Dice, type DieValue } from '../types';

export const CATEGORY_COUNT = CATEGORY_ORDER.length;
export const CANONICAL_HAND_COUNT = 252;
export const PROPER_KEEP_STATE_COUNT = 210;
export const KEEP_STATE_COUNT = 462;
export const PROPER_TRANSITION_EDGES = 4116;
export const TOTAL_TRANSITION_EDGES = 4368;
export const EMPTY_KEEP_INDEX = 0;

const DIE_SIDES = 6;
const MAX_DICE = 5;
const KEY_BASE = 7; // digits 1..6 occupy non-zero base-7 slots; 0 is empty
const MAX_ENCODED_KEY = KEY_BASE ** MAX_DICE; // 16807 (keys 0..16806)
const FACTORIALS = [1, 1, 2, 6, 24, 120] as const;
const SIX_POWERS = [1, 6, 36, 216, 1296, 7776] as const;

export interface MultinomialTransitionGraph {
  /** Length 463 (KEEP_STATE_COUNT + 1); edges for k lie in [offsets[k], offsets[k + 1]). */
  readonly offsets: Uint32Array;
  /** Length 4368; target canonical hand index d in 0..251. */
  readonly targetHandIndices: Uint16Array;
  /** Length 4368; exact multinomial probability P(d | k). */
  readonly probabilities: Float64Array;
}

export interface HandProperKeepGraph {
  /** Length 253 (CANONICAL_HAND_COUNT + 1); proper keeps for hand d lie in [offsets[d], offsets[d + 1]). */
  readonly offsets: Uint32Array;
  /** Length 4116; proper keep state index k in 0..209 (sorted ascending per hand). */
  readonly keepIndices: Uint16Array;
}

function generateMultisets(length: number): (readonly DieValue[])[] {
  const results: (readonly DieValue[])[] = [];
  const current: DieValue[] = [];

  function backtrack(startFace: DieValue, remaining: number): void {
    if (remaining === 0) {
      results.push([...current]);
      return;
    }
    for (let face = startFace; face <= DIE_SIDES; face++) {
      current.push(face as DieValue);
      backtrack(face as DieValue, remaining - 1);
      current.pop();
    }
  }

  backtrack(1, length);
  return results;
}

/**
 * Encodes an arbitrary-order multiset of 0..5 dice into a unique base-7 integer
 * based on its sorted face values, without mutating the input array.
 */
function encodeMultisetKey(values: readonly DieValue[]): number {
  let c1 = 0;
  let c2 = 0;
  let c3 = 0;
  let c4 = 0;
  let c5 = 0;
  let c6 = 0;

  for (let i = 0; i < values.length; i++) {
    switch (values[i]) {
      case 1:
        c1++;
        break;
      case 2:
        c2++;
        break;
      case 3:
        c3++;
        break;
      case 4:
        c4++;
        break;
      case 5:
        c5++;
        break;
      case 6:
        c6++;
        break;
      default:
        throw new Error(`Invalid die value: ${String(values[i])}`);
    }
  }

  let key = 0;
  for (let i = 0; i < c1; i++) key = key * KEY_BASE + 1;
  for (let i = 0; i < c2; i++) key = key * KEY_BASE + 2;
  for (let i = 0; i < c3; i++) key = key * KEY_BASE + 3;
  for (let i = 0; i < c4; i++) key = key * KEY_BASE + 4;
  for (let i = 0; i < c5; i++) key = key * KEY_BASE + 5;
  for (let i = 0; i < c6; i++) key = key * KEY_BASE + 6;
  return key;
}

function encodeSortedCountsKey(
  c1: number,
  c2: number,
  c3: number,
  c4: number,
  c5: number,
  c6: number,
): number {
  let key = 0;
  for (let i = 0; i < c1; i++) key = key * KEY_BASE + 1;
  for (let i = 0; i < c2; i++) key = key * KEY_BASE + 2;
  for (let i = 0; i < c3; i++) key = key * KEY_BASE + 3;
  for (let i = 0; i < c4; i++) key = key * KEY_BASE + 4;
  for (let i = 0; i < c5; i++) key = key * KEY_BASE + 5;
  for (let i = 0; i < c6; i++) key = key * KEY_BASE + 6;
  return key;
}

function buildCanonicalHands(): readonly Dice[] {
  const multisets = generateMultisets(MAX_DICE);
  const hands: Dice[] = new Array<Dice>(multisets.length);
  for (let i = 0; i < multisets.length; i++) {
    const m = multisets[i];
    if (
      m === undefined ||
      m.length !== 5 ||
      m[0] === undefined ||
      m[1] === undefined ||
      m[2] === undefined ||
      m[3] === undefined ||
      m[4] === undefined
    ) {
      throw new Error('Unexpected canonical hand shape.');
    }
    hands[i] = [m[0], m[1], m[2], m[3], m[4]] as const;
  }
  return hands;
}

function buildKeepStates(): {
  readonly keepStates: readonly (readonly DieValue[])[];
  readonly keepStateSizes: Uint8Array;
} {
  const keepStates: (readonly DieValue[])[] = [];
  const sizes: number[] = [];

  for (let s = 0; s <= MAX_DICE; s++) {
    const level = generateMultisets(s);
    for (let i = 0; i < level.length; i++) {
      const state = level[i];
      if (state === undefined) {
        throw new Error('Unexpected keep state entry.');
      }
      keepStates.push(state);
      sizes.push(s);
    }
  }

  return {
    keepStates,
    keepStateSizes: Uint8Array.from(sizes),
  };
}

export const CANONICAL_HANDS: readonly Dice[] = buildCanonicalHands();

const { keepStates: BUILT_KEEP_STATES, keepStateSizes: BUILT_KEEP_STATE_SIZES } =
  buildKeepStates();

export const KEEP_STATES: readonly (readonly DieValue[])[] = BUILT_KEEP_STATES;
export const KEEP_STATE_SIZES: Uint8Array = BUILT_KEEP_STATE_SIZES;

const HAND_KEY_TO_INDEX = new Int16Array(MAX_ENCODED_KEY).fill(-1);
for (let d = 0; d < CANONICAL_HANDS.length; d++) {
  const hand = CANONICAL_HANDS[d];
  if (hand !== undefined) {
    HAND_KEY_TO_INDEX[encodeMultisetKey(hand)] = d;
  }
}

const KEEP_KEY_TO_INDEX = new Int16Array(MAX_ENCODED_KEY).fill(-1);
for (let k = 0; k < KEEP_STATES.length; k++) {
  const keep = KEEP_STATES[k];
  if (keep !== undefined) {
    KEEP_KEY_TO_INDEX[encodeMultisetKey(keep)] = k;
  }
}

export function diceToCanonicalIndex(dice: Dice): number {
  const index = HAND_KEY_TO_INDEX[encodeMultisetKey(dice)];
  if (index === undefined || index < 0) {
    throw new Error(`Unable to map dice to canonical index: ${dice.join(',')}`);
  }
  return index;
}

export function keepValuesToIndex(values: readonly DieValue[]): number {
  if (values.length > MAX_DICE) {
    throw new Error(
      `Keep state length must be between 0 and ${MAX_DICE}, received ${values.length}.`,
    );
  }
  const index = KEEP_KEY_TO_INDEX[encodeMultisetKey(values)];
  if (index === undefined || index < 0) {
    throw new Error(
      `Unable to map keep values to index: ${values.join(',')}`,
    );
  }
  return index;
}

function getFactorial(n: number): number {
  const value = FACTORIALS[n];
  if (value === undefined) {
    throw new Error(`Factorial out of range: ${n}`);
  }
  return value;
}

function getSixPower(n: number): number {
  const value = SIX_POWERS[n];
  if (value === undefined) {
    throw new Error(`Power of 6 out of range: ${n}`);
  }
  return value;
}

function countFaces(values: readonly DieValue[]): readonly [number, number, number, number, number, number] {
  let c1 = 0;
  let c2 = 0;
  let c3 = 0;
  let c4 = 0;
  let c5 = 0;
  let c6 = 0;
  for (let i = 0; i < values.length; i++) {
    switch (values[i]) {
      case 1:
        c1++;
        break;
      case 2:
        c2++;
        break;
      case 3:
        c3++;
        break;
      case 4:
        c4++;
        break;
      case 5:
        c5++;
        break;
      case 6:
        c6++;
        break;
    }
  }
  return [c1, c2, c3, c4, c5, c6];
}

export function buildTransitionGraph(): MultinomialTransitionGraph {
  const offsets = new Uint32Array(KEEP_STATE_COUNT + 1);
  const targetHandIndices = new Uint16Array(TOTAL_TRANSITION_EDGES);
  const probabilities = new Float64Array(TOTAL_TRANSITION_EDGES);

  // Precompute outcome multisets and their exact multinomial probabilities by reroll count r = 0..5.
  const outcomeCountsByR: (readonly (readonly [number, number, number, number, number, number])[])[] = [];
  const outcomeProbsByR: (readonly number[])[] = [];

  for (let r = 0; r <= MAX_DICE; r++) {
    const outcomes = generateMultisets(r);
    const rFact = getFactorial(r);
    const denom = getSixPower(r);
    const faceCountList: (readonly [number, number, number, number, number, number])[] = [];
    const probList: number[] = [];

    for (let i = 0; i < outcomes.length; i++) {
      const outcome = outcomes[i];
      if (outcome === undefined) {
        throw new Error('Unexpected outcome multiset entry.');
      }
      const counts = countFaces(outcome);
      const permDenom =
        getFactorial(counts[0]) *
        getFactorial(counts[1]) *
        getFactorial(counts[2]) *
        getFactorial(counts[3]) *
        getFactorial(counts[4]) *
        getFactorial(counts[5]);
      faceCountList.push(counts);
      probList.push(rFact / permDenom / denom);
    }

    outcomeCountsByR.push(faceCountList);
    outcomeProbsByR.push(probList);
  }

  let edgeCursor = 0;
  for (let k = 0; k < KEEP_STATE_COUNT; k++) {
    offsets[k] = edgeCursor;
    const keep = KEEP_STATES[k];
    if (keep === undefined) {
      throw new Error(`Missing keep state at index ${k}.`);
    }
    const r = MAX_DICE - keep.length;
    const keepCounts = countFaces(keep);
    const outcomes = outcomeCountsByR[r];
    const probs = outcomeProbsByR[r];

    if (outcomes === undefined || probs === undefined) {
      throw new Error(`Missing outcome table for reroll count ${r}.`);
    }

    for (let i = 0; i < outcomes.length; i++) {
      const q = outcomes[i];
      const p = probs[i];
      if (q === undefined || p === undefined) {
        throw new Error(`Missing outcome entry for r=${r}, i=${i}.`);
      }
      const mergedKey = encodeSortedCountsKey(
        keepCounts[0] + q[0],
        keepCounts[1] + q[1],
        keepCounts[2] + q[2],
        keepCounts[3] + q[3],
        keepCounts[4] + q[4],
        keepCounts[5] + q[5],
      );
      const handIndex = HAND_KEY_TO_INDEX[mergedKey];
      if (handIndex === undefined || handIndex < 0) {
        throw new Error(`Merged hand key not found: ${mergedKey}`);
      }
      targetHandIndices[edgeCursor] = handIndex;
      probabilities[edgeCursor] = p;
      edgeCursor++;
    }
  }
  offsets[KEEP_STATE_COUNT] = edgeCursor;

  if (edgeCursor !== TOTAL_TRANSITION_EDGES) {
    throw new Error(
      `Expected ${TOTAL_TRANSITION_EDGES} transition edges, built ${edgeCursor}.`,
    );
  }

  return {
    offsets,
    targetHandIndices,
    probabilities,
  };
}

export const TRANSITION_GRAPH: MultinomialTransitionGraph =
  buildTransitionGraph();

export function buildHandProperKeepGraph(): HandProperKeepGraph {
  const degrees = new Uint32Array(CANONICAL_HAND_COUNT);

  for (let k = 0; k < PROPER_KEEP_STATE_COUNT; k++) {
    const start = TRANSITION_GRAPH.offsets[k];
    const end = TRANSITION_GRAPH.offsets[k + 1];
    if (start === undefined || end === undefined) {
      throw new Error(`Missing transition offsets for keep state ${k}.`);
    }
    for (let e = start; e < end; e++) {
      const d = TRANSITION_GRAPH.targetHandIndices[e];
      if (d === undefined) {
        throw new Error(`Missing target hand index at edge ${e}.`);
      }
      degrees[d] = (degrees[d] ?? 0) + 1;
    }
  }

  const offsets = new Uint32Array(CANONICAL_HAND_COUNT + 1);
  let totalEdges = 0;
  for (let d = 0; d < CANONICAL_HAND_COUNT; d++) {
    offsets[d] = totalEdges;
    totalEdges += degrees[d] ?? 0;
  }
  offsets[CANONICAL_HAND_COUNT] = totalEdges;

  if (totalEdges !== PROPER_TRANSITION_EDGES) {
    throw new Error(
      `Expected ${PROPER_TRANSITION_EDGES} reverse proper-keep edges, built ${totalEdges}.`,
    );
  }

  const keepIndices = new Uint16Array(totalEdges);
  const cursors = new Uint32Array(offsets.subarray(0, CANONICAL_HAND_COUNT));

  for (let k = 0; k < PROPER_KEEP_STATE_COUNT; k++) {
    const start = TRANSITION_GRAPH.offsets[k];
    const end = TRANSITION_GRAPH.offsets[k + 1];
    if (start === undefined || end === undefined) {
      throw new Error(`Missing transition offsets for keep state ${k}.`);
    }
    for (let e = start; e < end; e++) {
      const d = TRANSITION_GRAPH.targetHandIndices[e];
      if (d === undefined) {
        throw new Error(`Missing target hand index at edge ${e}.`);
      }
      const pos = cursors[d];
      if (pos === undefined) {
        throw new Error(`Missing cursor for hand ${d}.`);
      }
      keepIndices[pos] = k;
      cursors[d] = pos + 1;
    }
  }

  return {
    offsets,
    keepIndices,
  };
}

export const HAND_PROPER_KEEP_GRAPH: HandProperKeepGraph =
  buildHandProperKeepGraph();

export function buildScoreMatrix(): Uint8Array {
  const matrix = new Uint8Array(CANONICAL_HAND_COUNT * CATEGORY_COUNT);
  for (let d = 0; d < CANONICAL_HAND_COUNT; d++) {
    const hand = CANONICAL_HANDS[d];
    if (hand === undefined) {
      throw new Error(`Missing canonical hand at index ${d}.`);
    }
    const rowOffset = d * CATEGORY_COUNT;
    for (let c = 0; c < CATEGORY_COUNT; c++) {
      const category = CATEGORY_ORDER[c];
      if (category === undefined) {
        throw new Error(`Missing category at index ${c}.`);
      }
      matrix[rowOffset + c] = scoreCategory(hand, category);
    }
  }
  return matrix;
}

export const SCORE_MATRIX: Uint8Array = buildScoreMatrix();
