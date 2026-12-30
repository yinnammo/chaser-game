import { describe, expect, it } from 'vitest';
import { STANDARD_EV_NOISE, type AiDifficulty } from './aiPolicy';
import {
  canPlayerCommitScore,
  canPlayerRollDice,
  canPlayerToggleLock,
  createInitialMatchState,
  matchReducer,
  resolveAiTurnInstant,
  stepAiTurn,
  type MatchActor,
  type MatchState,
} from './matchReducer';
import { getTotalScore, scorecardToBitmask } from './scoring';
import { computeMaskTables, getBestAction, type MaskTables } from './solver/dp';
import { PRECOMPUTED_EV_TABLE } from './solver/evTable';
import { createMulberry32 } from './solver/monteCarlo';
import { CATEGORY_ORDER, type CategoryId, type Dice, type RngFn, type Scorecard } from './types';

function makeSequenceRng(values: readonly number[], fallback = 0): RngFn {
  let idx = 0;
  return () => {
    const val = values[idx];
    idx += 1;
    return val ?? fallback;
  };
}

function fillScorecard(override: Partial<Scorecard> = {}): Scorecard {
  return {
    chase_off: 0,
    straight: 0,
    even_straight: 0,
    four_dice: 0,
    full_house: 0,
    choice: 0,
    six_beans: 0,
    five_beans: 0,
    four_beans: 0,
    three_beans: 0,
    two_beans: 0,
    aces: 0,
    ...override,
  };
}

function dieToRng(die: 1 | 2 | 3 | 4 | 5 | 6): number {
  return (die - 0.5) / 6;
}

describe('matchReducer & atomic AI stepper', () => {
  it('randomly selects firstActor across seeded trials and re-rolls on NEW_MATCH', () => {
    const rng = createMulberry32(12345);
    const seen = new Set<MatchActor>();
    for (let i = 0; i < 40; i++) {
      const state = createInitialMatchState('standard', rng, `match-${i}`);
      seen.add(state.firstActor);
      expect(state.activeActor).toBe(state.firstActor);
      expect(state.round).toBe(1);
      expect(state.phase).toBe('AWAITING_FIRST_ROLL');
      expect(state.rollsUsed).toBe(0);
      expect(state.pendingAiReroll).toBeNull();
      expect(state.lastAiStep).toBeNull();
      expect(state.winner).toBeNull();
    }
    expect(seen.has('PLAYER')).toBe(true);
    expect(seen.has('AI')).toBe(true);

    const playerStart = createInitialMatchState('standard', () => 0.1, 'm-1');
    expect(playerStart.firstActor).toBe('PLAYER');
    const restarted = matchReducer(
      {
        ...playerStart,
        lastAiStep: { type: 'SCORE', round: 1, category: 'aces', score: 3 },
      },
      { type: 'NEW_MATCH', difficulty: 'master', matchId: 'm-2' },
      () => 0.9,
    );
    expect(restarted.matchId).toBe('m-2');
    expect(restarted.difficulty).toBe('master');
    expect(restarted.firstActor).toBe('AI');
    expect(restarted.activeActor).toBe('AI');
    expect(restarted.lastAiStep).toBeNull();
    expect(restarted.pendingAiReroll).toBeNull();
  });

  it('permission helpers match actual reducer legality and illegal actions return exact same reference', () => {
    // AI turn: all player actions forbidden
    const aiState = createInitialMatchState('master', () => 0.9, 'ai-first');
    expect(canPlayerRollDice(aiState)).toBe(false);
    expect(canPlayerToggleLock(aiState)).toBe(false);
    expect(canPlayerCommitScore(aiState, 'aces')).toBe(false);
    expect(matchReducer(aiState, { type: 'PLAYER_ROLL_DICE' })).toBe(aiState);
    expect(matchReducer(aiState, { type: 'PLAYER_TOGGLE_LOCK', index: 0 })).toBe(aiState);
    expect(matchReducer(aiState, { type: 'PLAYER_COMMIT_SCORE', category: 'aces' })).toBe(aiState);

    // Player AWAITING_FIRST_ROLL: can roll only
    let state = createInitialMatchState('standard', () => 0.1, 'p-first');
    expect(canPlayerRollDice(state)).toBe(true);
    expect(canPlayerToggleLock(state)).toBe(false);
    expect(canPlayerCommitScore(state, 'aces')).toBe(false);
    expect(matchReducer(state, { type: 'PLAYER_TOGGLE_LOCK', index: 0 })).toBe(state);
    expect(matchReducer(state, { type: 'PLAYER_COMMIT_SCORE', category: 'aces' })).toBe(state);
    expect(stepAiTurn(state, PRECOMPUTED_EV_TABLE)).toBe(state);

    // Player IN_TURN roll 1: can roll, lock, commit unfilled
    state = matchReducer(state, { type: 'PLAYER_ROLL_DICE' }, makeSequenceRng([0.1, 0.3, 0.5, 0.7, 0.9]));
    expect(canPlayerRollDice(state)).toBe(true);
    expect(canPlayerToggleLock(state)).toBe(true);
    expect(canPlayerCommitScore(state, 'aces')).toBe(true);

    // Locking all 5 dice blocks rolling
    for (let i = 0; i < 5; i++) {
      state = matchReducer(state, { type: 'PLAYER_TOGGLE_LOCK', index: i as 0 | 1 | 2 | 3 | 4 });
    }
    expect(canPlayerRollDice(state)).toBe(false);
    expect(matchReducer(state, { type: 'PLAYER_ROLL_DICE' })).toBe(state);

    // Unlock 1 and roll until rollsUsed === 3
    state = matchReducer(state, { type: 'PLAYER_TOGGLE_LOCK', index: 0 });
    expect(canPlayerRollDice(state)).toBe(true);
    state = matchReducer(state, { type: 'PLAYER_ROLL_DICE' }, () => 0.2);
    state = matchReducer(state, { type: 'PLAYER_ROLL_DICE' }, () => 0.4);
    expect(state.rollsUsed).toBe(3);
    expect(canPlayerRollDice(state)).toBe(false);
    expect(canPlayerToggleLock(state)).toBe(false);
    expect(matchReducer(state, { type: 'PLAYER_ROLL_DICE' })).toBe(state);
    expect(matchReducer(state, { type: 'PLAYER_TOGGLE_LOCK', index: 0 })).toBe(state);

    // Already-filled category cannot be committed again
    const filledState: MatchState = {
      ...state,
      playerScores: { ...state.playerScores, aces: 2 },
    };
    expect(canPlayerCommitScore(filledState, 'aces')).toBe(false);
    expect(matchReducer(filledState, { type: 'PLAYER_COMMIT_SCORE', category: 'aces' })).toBe(filledState);

    // MATCH_OVER blocks both player actions and stepAiTurn
    const overState: MatchState = {
      ...filledState,
      phase: 'MATCH_OVER',
      winner: 'DRAW',
    };
    expect(canPlayerRollDice(overState)).toBe(false);
    expect(canPlayerToggleLock(overState)).toBe(false);
    expect(canPlayerCommitScore(overState, 'six_beans')).toBe(false);
    expect(matchReducer(overState, { type: 'PLAYER_ROLL_DICE' })).toBe(overState);
    expect(matchReducer(overState, { type: 'PLAYER_TOGGLE_LOCK', index: 0 })).toBe(overState);
    expect(matchReducer(overState, { type: 'PLAYER_COMMIT_SCORE', category: 'six_beans' })).toBe(overState);
    expect(stepAiTurn(overState, PRECOMPUTED_EV_TABLE)).toBe(overState);
  });

  it('preserves lastAiStep during player actions and does not mutate original state', () => {
    const initialLastAiStep = {
      type: 'SCORE' as const,
      round: 1,
      category: 'straight' as const,
      score: 40,
    };
    const baseState: MatchState = {
      ...createInitialMatchState('standard', () => 0.1, 'immutability'),
      lastAiStep: initialLastAiStep,
    };
    const origDice = [...baseState.dice];
    const origLocks = [...baseState.locked];
    const origPlayerScores = { ...baseState.playerScores };
    const origAiScores = { ...baseState.aiScores };

    const rolled = matchReducer(baseState, { type: 'PLAYER_ROLL_DICE' }, () => 0.8);
    expect(rolled.lastAiStep).toEqual(initialLastAiStep);
    expect(baseState.dice).toEqual(origDice);

    const locked = matchReducer(rolled, { type: 'PLAYER_TOGGLE_LOCK', index: 2 });
    expect(locked.lastAiStep).toEqual(initialLastAiStep);
    expect(rolled.locked).toEqual(origLocks);

    const committed = matchReducer(locked, { type: 'PLAYER_COMMIT_SCORE', category: 'six_beans' });
    expect(committed.lastAiStep).toEqual(initialLastAiStep);
    expect(locked.playerScores).toEqual(origPlayerScores);
    expect(baseState.aiScores).toEqual(origAiScores);

    const afterAiRoll = stepAiTurn(committed, PRECOMPUTED_EV_TABLE, () => 0.5);
    expect(afterAiRoll.lastAiStep?.type).toBe('ROLL');
    expect(committed.lastAiStep).toEqual(initialLastAiStep);
  });

  it('atomic stepper executes ROLL -> LOCK -> REROLL -> SCORE and clears pendingAiReroll', () => {
    // Master AI with dice [6, 6, 6, 1, 2] on roll 1 locks the three 6s (non-empty keepValues).
    const state0 = createInitialMatchState('master', () => 0.9, 'stepper-seq');
    const step1 = stepAiTurn(
      state0,
      PRECOMPUTED_EV_TABLE,
      makeSequenceRng([dieToRng(6), dieToRng(6), dieToRng(6), dieToRng(1), dieToRng(2)]),
    );
    expect(step1.phase).toBe('IN_TURN');
    expect(step1.rollsUsed).toBe(1);
    expect(step1.pendingAiReroll).toBeNull();
    expect(step1.lastAiStep).toEqual({
      type: 'ROLL',
      round: 1,
      rollNumber: 1,
      dice: [6, 6, 6, 1, 2],
    });

    const step2 = stepAiTurn(step1, PRECOMPUTED_EV_TABLE);
    expect(step2.lastAiStep?.type).toBe('LOCK');
    expect(step2.pendingAiReroll).not.toBeNull();
    expect(step2.rollsUsed).toBe(1);

    // Next step MUST execute REROLL with pendingAiReroll.locks and clear pendingAiReroll
    const step3 = stepAiTurn(
      step2,
      PRECOMPUTED_EV_TABLE,
      makeSequenceRng([dieToRng(6), dieToRng(6)]),
    );
    expect(step3.lastAiStep?.type).toBe('REROLL');
    expect(step3.pendingAiReroll).toBeNull();
    expect(step3.rollsUsed).toBe(2);
    expect(step3.dice).toEqual([6, 6, 6, 6, 6]);

    // Roll 2 with [6,6,6,6,6] scores chase_off (50) and hands off to PLAYER
    const step4 = stepAiTurn(step3, PRECOMPUTED_EV_TABLE);
    expect(step4.lastAiStep).toEqual({
      type: 'SCORE',
      round: 1,
      category: 'chase_off',
      score: 50,
    });
    expect(step4.aiScores.chase_off).toBe(50);
    expect(step4.activeActor).toBe('PLAYER');
    expect(step4.round).toBe(1);
    expect(step4.phase).toBe('AWAITING_FIRST_ROLL');
    expect(step4.rollsUsed).toBe(0);
    expect(step4.locked).toEqual([false, false, false, false, false]);
  });

  it('rerolls immediately without an empty LOCK tick when keepValues.length === 0', () => {
    const mask = 0;
    // Find a hand where optimal action on roll 1 is REROLL with keepValues.length === 0
    let targetDice: Dice | null = null;
    const tables = computeMaskTables(mask, PRECOMPUTED_EV_TABLE);
    const candidates: readonly Dice[] = [
      [1, 1, 2, 3, 4],
      [1, 2, 3, 4, 6],
      [1, 1, 2, 2, 3],
      [1, 2, 2, 3, 4],
      [1, 1, 1, 2, 3],
      [1, 3, 3, 4, 6],
      [2, 2, 3, 4, 6],
    ];
    for (const dice of candidates) {
      const best = getBestAction(mask, dice, 1, PRECOMPUTED_EV_TABLE, tables);
      if (best.type === 'REROLL' && best.keepValues.length === 0) {
        targetDice = dice;
        break;
      }
    }
    // Fallback: late-game mask where only chase_off (50) and four_dice remain open
    let effectiveScores = createInitialMatchState('master', () => 0.9, 'empty-keep').aiScores;
    if (targetDice === null) {
      effectiveScores = fillScorecard({ chase_off: null, four_dice: null });
      const effectiveMask = scorecardToBitmask(effectiveScores);
      const lateTables = computeMaskTables(effectiveMask, PRECOMPUTED_EV_TABLE);
      const lateCandidates: readonly Dice[] = [
        [1, 2, 3, 4, 6],
        [1, 2, 3, 5, 6],
        [2, 2, 3, 4, 5],
      ];
      for (const dice of lateCandidates) {
        const best = getBestAction(effectiveMask, dice, 1, PRECOMPUTED_EV_TABLE, lateTables);
        if (best.type === 'REROLL' && best.keepValues.length === 0) {
          targetDice = dice;
          break;
        }
      }
    }
    expect(targetDice).not.toBeNull();
    const state: MatchState = {
      ...createInitialMatchState('master', () => 0.9, 'reroll-all'),
      phase: 'IN_TURN',
      rollsUsed: 1,
      dice: targetDice as Dice,
      locked: [false, false, false, false, false],
      aiScores: effectiveScores,
      pendingAiReroll: null,
    };
    const next = stepAiTurn(state, PRECOMPUTED_EV_TABLE, () => dieToRng(5));
    expect(next.lastAiStep?.type).toBe('REROLL');
    if (next.lastAiStep?.type === 'REROLL') {
      expect(next.lastAiStep.keepValues).toEqual([]);
      expect(next.lastAiStep.rollNumber).toBe(2);
    }
    expect(next.pendingAiReroll).toBeNull();
    expect(next.rollsUsed).toBe(2);
    expect(next.dice).toEqual([5, 5, 5, 5, 5]);
  });

  it('prevents standard AI lock-reroll oscillation under adversarial RNG', () => {
    const rng = createMulberry32(999);
    for (let i = 0; i < 100; i++) {
      let state = createInitialMatchState('standard', () => 0.9, `osc-${i}`);
      let steps = 0;
      let sawLock = false;
      while (state.activeActor === 'AI' && state.phase !== 'MATCH_OVER') {
        const prevStep = state.lastAiStep;
        state = stepAiTurn(state, PRECOMPUTED_EV_TABLE, rng);
        steps += 1;
        expect(steps).toBeLessThanOrEqual(6);
        if (prevStep?.type === 'LOCK') {
          sawLock = true;
          expect(state.lastAiStep?.type).toBe('REROLL');
          expect(state.pendingAiReroll).toBeNull();
        }
      }
      expect(state.activeActor).toBe('PLAYER');
      expect(sawLock || steps <= 4).toBe(true);
    }
  });

  it('completes round 12 with exact PLAYER_WIN, AI_WIN, and DRAW for both firstActors', () => {
    const scenarios: readonly {
      firstActor: MatchActor;
      playerAces: number;
      aiAces: number;
      expectedWinner: 'PLAYER_WIN' | 'AI_WIN' | 'DRAW';
    }[] = [
      { firstActor: 'PLAYER', playerAces: 5, aiAces: 1, expectedWinner: 'PLAYER_WIN' },
      { firstActor: 'PLAYER', playerAces: 1, aiAces: 5, expectedWinner: 'AI_WIN' },
      { firstActor: 'PLAYER', playerAces: 3, aiAces: 3, expectedWinner: 'DRAW' },
      { firstActor: 'AI', playerAces: 5, aiAces: 1, expectedWinner: 'PLAYER_WIN' },
      { firstActor: 'AI', playerAces: 1, aiAces: 5, expectedWinner: 'AI_WIN' },
      { firstActor: 'AI', playerAces: 3, aiAces: 3, expectedWinner: 'DRAW' },
    ];

    for (const s of scenarios) {
      const playerDice: Dice = [
        ...(Array(s.playerAces).fill(1) as (1 | 6)[]),
        ...(Array(5 - s.playerAces).fill(6) as (1 | 6)[]),
      ] as unknown as Dice;
      const aiDice: Dice = [
        ...(Array(s.aiAces).fill(1) as (1 | 6)[]),
        ...(Array(5 - s.aiAces).fill(6) as (1 | 6)[]),
      ] as unknown as Dice;

      let state: MatchState = {
        ...createInitialMatchState('master', () => (s.firstActor === 'PLAYER' ? 0.1 : 0.9), 'end-test'),
        round: 12,
        playerScores: fillScorecard({ aces: null }),
        aiScores: fillScorecard({ aces: null }),
      };

      if (s.firstActor === 'PLAYER') {
        state = matchReducer(state, { type: 'PLAYER_ROLL_DICE' }, makeSequenceRng(playerDice.map(dieToRng)));
        state = matchReducer(state, { type: 'PLAYER_COMMIT_SCORE', category: 'aces' });
        expect(state.phase).toBe('AWAITING_FIRST_ROLL');
        expect(state.round).toBe(12);
        expect(state.activeActor).toBe('AI');

        // Roll initial aiDice, then rerolls always yield 6 so exact count of 1s stays s.aiAces.
        state = stepAiTurn(state, PRECOMPUTED_EV_TABLE, makeSequenceRng(aiDice.map(dieToRng)));
        state = resolveAiTurnInstant(state, PRECOMPUTED_EV_TABLE, () => dieToRng(6));
      } else {
        state = stepAiTurn(state, PRECOMPUTED_EV_TABLE, makeSequenceRng(aiDice.map(dieToRng)));
        state = resolveAiTurnInstant(state, PRECOMPUTED_EV_TABLE, () => dieToRng(6));
        expect(state.phase).toBe('AWAITING_FIRST_ROLL');
        expect(state.round).toBe(12);
        expect(state.activeActor).toBe('PLAYER');

        state = matchReducer(state, { type: 'PLAYER_ROLL_DICE' }, makeSequenceRng(playerDice.map(dieToRng)));
        state = matchReducer(state, { type: 'PLAYER_COMMIT_SCORE', category: 'aces' });
      }

      expect(state.phase).toBe('MATCH_OVER');
      expect(state.round).toBe(12);
      expect(getTotalScore(state.playerScores)).toBe(s.playerAces);
      expect(getTotalScore(state.aiScores)).toBe(s.aiAces);
      expect(state.winner).toBe(s.expectedWinner);
    }
  });

  it('runs a complete 12-round match cleanly for both firstActors and increments round only after secondActor commits', () => {
    for (const firstRng of [0.1, 0.9]) {
      const rng = createMulberry32(firstRng === 0.1 ? 101 : 202);
      let state = createInitialMatchState('master', () => firstRng, `full-${firstRng}`);
      const firstActor = state.firstActor;
      let roundsObserved = 1;

      while (state.phase !== 'MATCH_OVER') {
        if (state.activeActor === 'PLAYER') {
          state = matchReducer(state, { type: 'PLAYER_ROLL_DICE' }, rng);
          const unfilled = CATEGORY_ORDER.find((c) => state.playerScores[c] === null) as CategoryId;
          const prevRound = state.round;
          state = matchReducer(state, { type: 'PLAYER_COMMIT_SCORE', category: unfilled });
          if (state.phase !== 'MATCH_OVER') {
            if (firstActor === 'PLAYER') {
              expect(state.round).toBe(prevRound);
            } else {
              expect(state.round).toBe(prevRound + 1);
              roundsObserved = state.round;
            }
          }
        } else {
          const prevRound = state.round;
          state = resolveAiTurnInstant(state, PRECOMPUTED_EV_TABLE, rng);
          if (state.phase !== 'MATCH_OVER') {
            if (firstActor === 'AI') {
              expect(state.round).toBe(prevRound);
            } else {
              expect(state.round).toBe(prevRound + 1);
              roundsObserved = state.round;
            }
          }
        }
      }

      expect(roundsObserved).toBe(12);
      expect(state.round).toBe(12);
      expect(state.winner).not.toBeNull();
    }
  });

  it('calibration gate: 2,000 seeded full games per difficulty using cached MaskTables', () => {
    const games = 2000;
    const cache = new Map<number, MaskTables>();
    const getTables = (mask: number): MaskTables => {
      const existing = cache.get(mask);
      if (existing !== undefined) return existing;
      const created = computeMaskTables(mask, PRECOMPUTED_EV_TABLE);
      cache.set(mask, created);
      return created;
    };

    const simulateDifficulty = (difficulty: AiDifficulty, seed: number) => {
      const rng = createMulberry32(seed);
      const start = performance.now();
      let sum = 0;
      let sumSq = 0;

      for (let g = 0; g < games; g++) {
        let state = createInitialMatchState(difficulty, () => 0.9, `cal-${difficulty}-${g}`);
        while (state.phase !== 'MATCH_OVER') {
          if (state.activeActor === 'AI') {
            let steps = 0;
            while (state.activeActor === 'AI' && state.phase !== 'MATCH_OVER') {
              steps += 1;
              if (steps > 10) {
                throw new Error(`Exceeded 10 steps in calibration game ${g}`);
              }
              const tables =
                state.phase === 'IN_TURN' && state.pendingAiReroll === null
                  ? getTables(scorecardToBitmask(state.aiScores))
                  : undefined;
              state = stepAiTurn(state, PRECOMPUTED_EV_TABLE, rng, tables);
            }
          } else {
            // Player quickly fills first unfilled category so AI completes all 12 rounds.
            state = matchReducer(state, { type: 'PLAYER_ROLL_DICE' }, rng);
            const unfilled = CATEGORY_ORDER.find((c) => state.playerScores[c] === null) as CategoryId;
            state = matchReducer(state, { type: 'PLAYER_COMMIT_SCORE', category: unfilled });
          }
        }
        const total = getTotalScore(state.aiScores);
        sum += total;
        sumSq += total * total;
      }

      const elapsedMs = performance.now() - start;
      const mean = sum / games;
      const variance = Math.max(0, sumSq / games - mean * mean);
      const se = Math.sqrt(variance / games);
      return { mean, se, elapsedMs };
    };

    const standard = simulateDifficulty('standard', 202601);
    const master = simulateDifficulty('master', 202602);

    console.info(
      `[AI Calibration] games=${games} STANDARD_EV_NOISE=${STANDARD_EV_NOISE} ` +
        `standardMean=${standard.mean.toFixed(2)} standardSE=${standard.se.toFixed(2)} (${standard.elapsedMs.toFixed(0)}ms) ` +
        `masterMean=${master.mean.toFixed(2)} masterSE=${master.se.toFixed(2)} (${master.elapsedMs.toFixed(0)}ms)`,
    );

    expect(standard.mean).toBeGreaterThanOrEqual(130);
    expect(standard.mean).toBeLessThanOrEqual(155);
    expect(Math.abs(master.mean - 174.56)).toBeLessThanOrEqual(3 * master.se);
    expect(standard.mean).toBeLessThanOrEqual(master.mean - 15);
  }, 30_000);
});
