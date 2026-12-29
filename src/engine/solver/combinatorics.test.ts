import { describe, expect, it } from 'vitest';
import { scoreCategory } from '../scoring';
import { CATEGORY_ORDER, type Dice, type DieValue } from '../types';
import {
  buildHandProperKeepGraph,
  buildScoreMatrix,
  buildTransitionGraph,
  CANONICAL_HAND_COUNT,
  CANONICAL_HANDS,
  CATEGORY_COUNT,
  diceToCanonicalIndex,
  EMPTY_KEEP_INDEX,
  HAND_PROPER_KEEP_GRAPH,
  KEEP_STATE_COUNT,
  KEEP_STATE_SIZES,
  KEEP_STATES,
  keepValuesToIndex,
  PROPER_KEEP_STATE_COUNT,
  PROPER_TRANSITION_EDGES,
  SCORE_MATRIX,
  TOTAL_TRANSITION_EDGES,
  TRANSITION_GRAPH,
} from './combinatorics';

describe('solver combinatorics', () => {
  it('has exact canonical hand and keep state counts', () => {
    expect(CATEGORY_COUNT).toBe(12);
    expect(CANONICAL_HAND_COUNT).toBe(252);
    expect(PROPER_KEEP_STATE_COUNT).toBe(210);
    expect(KEEP_STATE_COUNT).toBe(462);
    expect(EMPTY_KEEP_INDEX).toBe(0);

    expect(CANONICAL_HANDS.length).toBe(252);
    expect(KEEP_STATES.length).toBe(462);
    expect(KEEP_STATE_SIZES.length).toBe(462);
    expect(KEEP_STATES[EMPTY_KEEP_INDEX]).toEqual([]);

    const seenHands = new Set<string>();
    for (const hand of CANONICAL_HANDS) {
      expect(hand.length).toBe(5);
      for (let i = 1; i < hand.length; i++) {
        const prev = hand[i - 1];
        const curr = hand[i];
        expect(prev).toBeDefined();
        expect(curr).toBeDefined();
        expect(curr! >= prev!).toBe(true);
      }
      const key = hand.join(',');
      expect(seenHands.has(key)).toBe(false);
      seenHands.add(key);
    }

    let properCount = 0;
    let fullCount = 0;
    const seenKeeps = new Set<string>();
    for (let k = 0; k < KEEP_STATE_COUNT; k++) {
      const keep = KEEP_STATES[k];
      const size = KEEP_STATE_SIZES[k];
      expect(keep).toBeDefined();
      expect(size).toBe(keep!.length);
      if (k < PROPER_KEEP_STATE_COUNT) {
        expect(size).toBeLessThanOrEqual(4);
        properCount++;
      } else {
        expect(size).toBe(5);
        fullCount++;
      }
      for (let i = 1; i < keep!.length; i++) {
        expect(keep![i]! >= keep![i - 1]!).toBe(true);
      }
      const key = keep!.join(',');
      expect(seenKeeps.has(key)).toBe(false);
      seenKeeps.add(key);
    }

    expect(properCount).toBe(210);
    expect(fullCount).toBe(252);
  });

  it('aligns KEEP_STATES[210 + d] with CANONICAL_HANDS[d]', () => {
    for (let d = 0; d < CANONICAL_HAND_COUNT; d++) {
      expect(KEEP_STATES[PROPER_KEEP_STATE_COUNT + d]).toEqual(
        CANONICAL_HANDS[d],
      );
    }
  });

  it('has exact CSR transition edge counts (4,116 proper + 252 identity = 4,368)', () => {
    const graph = buildTransitionGraph();
    expect(PROPER_TRANSITION_EDGES).toBe(4116);
    expect(TOTAL_TRANSITION_EDGES).toBe(4368);

    expect(graph.offsets.length).toBe(KEEP_STATE_COUNT + 1);
    expect(graph.targetHandIndices.length).toBe(4368);
    expect(graph.probabilities.length).toBe(4368);

    const properEnd = graph.offsets[PROPER_KEEP_STATE_COUNT];
    const totalEnd = graph.offsets[KEEP_STATE_COUNT];
    expect(properEnd).toBe(4116);
    expect(totalEnd).toBe(4368);

    // Module-level constant matches builder
    expect(TRANSITION_GRAPH.offsets).toEqual(graph.offsets);
    expect(TRANSITION_GRAPH.targetHandIndices).toEqual(graph.targetHandIndices);
    expect(TRANSITION_GRAPH.probabilities).toEqual(graph.probabilities);

    // Check identity edges for s = 5
    for (let d = 0; d < CANONICAL_HAND_COUNT; d++) {
      const k = PROPER_KEEP_STATE_COUNT + d;
      const start = graph.offsets[k]!;
      const end = graph.offsets[k + 1]!;
      expect(end - start).toBe(1);
      expect(graph.targetHandIndices[start]).toBe(d);
      expect(graph.probabilities[start]).toBe(1);
    }
  });

  it('round-trips diceToCanonicalIndex and keepValuesToIndex bijectively without mutating frozen inputs', () => {
    for (let d = 0; d < CANONICAL_HAND_COUNT; d++) {
      const hand = CANONICAL_HANDS[d]!;
      const frozenCanonical = Object.freeze([...hand]) as Dice;
      expect(diceToCanonicalIndex(frozenCanonical)).toBe(d);

      const reversed = Object.freeze([
        hand[4],
        hand[3],
        hand[2],
        hand[1],
        hand[0],
      ]) as Dice;
      expect(diceToCanonicalIndex(reversed)).toBe(d);
      expect(reversed).toEqual([hand[4], hand[3], hand[2], hand[1], hand[0]]);
    }

    const seenKeepIndices = new Set<number>();
    for (let k = 0; k < KEEP_STATE_COUNT; k++) {
      const keep = KEEP_STATES[k]!;
      const frozenKeep = Object.freeze([...keep]) as readonly DieValue[];
      const index = keepValuesToIndex(frozenKeep);
      expect(index).toBe(k);
      expect(seenKeepIndices.has(index)).toBe(false);
      seenKeepIndices.add(index);

      if (keep.length >= 2) {
        const reversedKeep = Object.freeze(
          [...keep].reverse(),
        ) as readonly DieValue[];
        expect(keepValuesToIndex(reversedKeep)).toBe(k);
        expect(reversedKeep).toEqual([...keep].reverse());
      }
    }
    expect(seenKeepIndices.size).toBe(462);

    // Empty keep edge case
    const frozenEmpty = Object.freeze([] as DieValue[]);
    expect(keepValuesToIndex(frozenEmpty)).toBe(EMPTY_KEEP_INDEX);

    // Unsorted spot checks
    const unsorted: Dice = Object.freeze([5, 1, 6, 2, 4]) as Dice;
    expect(diceToCanonicalIndex(unsorted)).toBe(
      diceToCanonicalIndex([1, 2, 4, 5, 6]),
    );
    expect(unsorted).toEqual([5, 1, 6, 2, 4]);

    // Invalid length throws
    expect(() => keepValuesToIndex([1, 2, 3, 4, 5, 6])).toThrow();
  });

  it('conserves multinomial probability for every keep state k in 0..461', () => {
    let maxError = 0;
    for (let k = 0; k < KEEP_STATE_COUNT; k++) {
      const start = TRANSITION_GRAPH.offsets[k]!;
      const end = TRANSITION_GRAPH.offsets[k + 1]!;
      expect(end).toBeGreaterThan(start);

      let sum = 0;
      const seenTargets = new Set<number>();
      for (let e = start; e < end; e++) {
        const target = TRANSITION_GRAPH.targetHandIndices[e]!;
        const prob = TRANSITION_GRAPH.probabilities[e]!;
        expect(target).toBeGreaterThanOrEqual(0);
        expect(target).toBeLessThan(CANONICAL_HAND_COUNT);
        expect(seenTargets.has(target)).toBe(false);
        seenTargets.add(target);
        expect(prob).toBeGreaterThan(0);
        sum += prob;
      }

      const error = Math.abs(sum - 1.0);
      if (error > maxError) {
        maxError = error;
      }
      expect(error).toBeLessThanOrEqual(1e-12);
    }

    console.info(
      `[combinatorics metrics] hands=${CANONICAL_HAND_COUNT}, keeps=${KEEP_STATE_COUNT} (proper=${PROPER_KEEP_STATE_COUNT}, full=${CANONICAL_HAND_COUNT}), edges=${TOTAL_TRANSITION_EDGES} (proper=${PROPER_TRANSITION_EDGES}, identity=${CANONICAL_HAND_COUNT}), maxProbError=${maxError.toExponential(3)}`,
    );
  });

  it('has exact unweighted outcome multiplicities summing to 6^5 = 7,776 from empty keep', () => {
    const start = TRANSITION_GRAPH.offsets[EMPTY_KEEP_INDEX]!;
    const end = TRANSITION_GRAPH.offsets[EMPTY_KEEP_INDEX + 1]!;
    expect(end - start).toBe(252);

    const totalOutcomes = 6 ** 5;
    expect(totalOutcomes).toBe(7776);

    let multiplicitySum = 0;
    const multiplicityByHand = new Map<number, number>();
    for (let e = start; e < end; e++) {
      const target = TRANSITION_GRAPH.targetHandIndices[e]!;
      const prob = TRANSITION_GRAPH.probabilities[e]!;
      const rawCount = prob * totalOutcomes;
      const roundedCount = Math.round(rawCount);
      expect(Math.abs(rawCount - roundedCount)).toBeLessThanOrEqual(1e-9);
      multiplicitySum += roundedCount;
      multiplicityByHand.set(target, roundedCount);
    }

    expect(multiplicitySum).toBe(7776);
    expect(
      multiplicityByHand.get(diceToCanonicalIndex([1, 1, 1, 1, 1])),
    ).toBe(1);
    expect(
      multiplicityByHand.get(diceToCanonicalIndex([1, 2, 3, 4, 5])),
    ).toBe(120);
  });

  it('maintains forward/reverse duality between TRANSITION_GRAPH and HAND_PROPER_KEEP_GRAPH', () => {
    const reverse = buildHandProperKeepGraph();
    expect(reverse.offsets.length).toBe(CANONICAL_HAND_COUNT + 1);
    expect(reverse.keepIndices.length).toBe(PROPER_TRANSITION_EDGES);
    expect(reverse.offsets[CANONICAL_HAND_COUNT]).toBe(4116);

    expect(HAND_PROPER_KEEP_GRAPH.offsets).toEqual(reverse.offsets);
    expect(HAND_PROPER_KEEP_GRAPH.keepIndices).toEqual(reverse.keepIndices);

    // Build forward edge set for s = 0..4
    const forwardPairs = new Set<number>();
    for (let k = 0; k < PROPER_KEEP_STATE_COUNT; k++) {
      const start = TRANSITION_GRAPH.offsets[k]!;
      const end = TRANSITION_GRAPH.offsets[k + 1]!;
      for (let e = start; e < end; e++) {
        const d = TRANSITION_GRAPH.targetHandIndices[e]!;
        forwardPairs.add(k * CANONICAL_HAND_COUNT + d);
      }
    }
    expect(forwardPairs.size).toBe(4116);

    // Build reverse edge set
    const reversePairs = new Set<number>();
    for (let d = 0; d < CANONICAL_HAND_COUNT; d++) {
      const start = reverse.offsets[d]!;
      const end = reverse.offsets[d + 1]!;
      expect(end).toBeGreaterThan(start);
      for (let e = start; e < end; e++) {
        const k = reverse.keepIndices[e]!;
        expect(k).toBeGreaterThanOrEqual(0);
        expect(k).toBeLessThan(PROPER_KEEP_STATE_COUNT);
        const pairKey = k * CANONICAL_HAND_COUNT + d;
        expect(reversePairs.has(pairKey)).toBe(false);
        reversePairs.add(pairKey);
      }
    }
    expect(reversePairs.size).toBe(4116);

    for (const pair of forwardPairs) {
      expect(reversePairs.has(pair)).toBe(true);
    }

    // Spot-check proper keep counts
    const fiveOnesIdx = diceToCanonicalIndex([1, 1, 1, 1, 1]);
    expect(
      reverse.offsets[fiveOnesIdx + 1]! - reverse.offsets[fiveOnesIdx]!,
    ).toBe(5);

    const straightIdx = diceToCanonicalIndex([1, 2, 3, 4, 5]);
    expect(
      reverse.offsets[straightIdx + 1]! - reverse.offsets[straightIdx]!,
    ).toBe(31);
  });

  it('matches scoreCategory exhaustively across all 252 x 12 = 3,024 cells', () => {
    const matrix = buildScoreMatrix();
    expect(matrix.length).toBe(CANONICAL_HAND_COUNT * CATEGORY_COUNT);
    expect(matrix.length).toBe(3024);
    expect(SCORE_MATRIX).toEqual(matrix);

    let discrepancies = 0;
    for (let d = 0; d < CANONICAL_HAND_COUNT; d++) {
      const hand = CANONICAL_HANDS[d]!;
      for (let c = 0; c < CATEGORY_COUNT; c++) {
        const category = CATEGORY_ORDER[c]!;
        const actual = matrix[d * CATEGORY_COUNT + c];
        const expected = scoreCategory(hand, category);
        if (actual !== expected) {
          discrepancies++;
        }
        expect(actual).toBe(expected);
      }
    }
    expect(discrepancies).toBe(0);
  });
});
