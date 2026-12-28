import { describe, expect, it } from 'vitest';
import {
  INITIAL_DICE,
  UNLOCKED_DICE,
  canRollDice,
  canToggleLock,
  canUndoScore,
  createEmptyScorecard,
  createInitialGameState,
  defaultGenerateGameId,
  gameReducer,
} from './gameReducer';
import { getTotalScore, scorecardToBitmask } from './scoring';
import {
  CATEGORY_ORDER,
  type AwaitingFirstRollState,
  type CategoryId,
  type Dice,
  type DiceLocks,
  type DieValue,
  type GameState,
  type RngFn,
  type Scorecard,
} from './types';

function faceToRng(face: DieValue): number {
  return (face - 1) / 6 + 0.01;
}

function createSequenceRng(faces: readonly DieValue[]): {
  rng: RngFn;
  getCallCount: () => number;
} {
  let index = 0;
  return {
    rng: () => {
      const face = faces[index];
      if (face === undefined) {
        throw new Error(
          `RNG sequence exhausted at call ${index} (length ${faces.length})`,
        );
      }
      index += 1;
      return faceToRng(face);
    },
    getCallCount: () => index,
  };
}

function createIdSequence(ids: readonly string[]): () => string {
  let index = 0;
  return () => {
    const id = ids[index];
    if (id === undefined) {
      throw new Error(`ID sequence exhausted at call ${index}`);
    }
    index += 1;
    return id;
  };
}

function buildScores(
  overrides: Partial<Record<CategoryId, number | null>>,
): Scorecard {
  return {
    ...createEmptyScorecard(),
    ...overrides,
  };
}

describe('createInitialGameState & helpers', () => {
  it('initializes a fresh turn-1 state with injected gameId', () => {
    const state = createInitialGameState('game-001');

    expect(state).toEqual({
      gameId: 'game-001',
      phase: 'AWAITING_FIRST_ROLL',
      turn: 1,
      rollsUsed: 0,
      dice: [1, 1, 1, 1, 1],
      locked: [false, false, false, false, false],
      scores: createEmptyScorecard(),
      undoSnapshot: null,
    });
    expect(state.dice).not.toBe(INITIAL_DICE);
    expect(state.locked).not.toBe(UNLOCKED_DICE);
  });

  it('accepts an injectable generateGameId when gameId is omitted', () => {
    const gen = createIdSequence(['injected-id-1']);
    const state = createInitialGameState(undefined, gen);

    expect(state.gameId).toBe('injected-id-1');
  });

  it('defaultGenerateGameId produces non-empty distinct ids', () => {
    const id1 = defaultGenerateGameId();
    const id2 = defaultGenerateGameId();

    expect(id1.length).toBeGreaterThan(0);
    expect(id2.length).toBeGreaterThan(0);
    expect(id1).not.toBe(id2);
  });

  it('creates an empty scorecard with all 12 categories set to null', () => {
    const scores = createEmptyScorecard();

    for (const category of CATEGORY_ORDER) {
      expect(scores[category]).toBeNull();
    }
    expect(Object.keys(scores)).toHaveLength(12);
    expect(scorecardToBitmask(scores)).toBe(0);
  });

  it('maps boundary rng values safely to 1..6', () => {
    const initial = createInitialGameState('rng-bounds');
    const boundaryValues = [0, 0.999999999, 0.166666666, 0.166666667, 1];
    let idx = 0;
    const rng: RngFn = () => {
      const value = boundaryValues[idx] ?? 0;
      idx += 1;
      return value;
    };

    const next = gameReducer(initial, { type: 'ROLL_DICE' }, rng);

    expect(next.dice).toEqual([1, 6, 1, 2, 6]);
  });
});

describe('AWAITING_FIRST_ROLL phase', () => {
  it('ignores TOGGLE_LOCK and COMMIT_SCORE as no-ops', () => {
    const initial = createInitialGameState('game-await');

    const afterLock = gameReducer(initial, { type: 'TOGGLE_LOCK', index: 0 });
    const afterCommit = gameReducer(initial, {
      type: 'COMMIT_SCORE',
      category: 'aces',
    });

    expect(afterLock).toBe(initial);
    expect(afterCommit).toBe(initial);
    expect(canToggleLock(initial)).toBe(false);
    expect(canRollDice(initial)).toBe(true);
    expect(canUndoScore(initial)).toBe(false);
  });

  it('ROLL_DICE rolls all 5 dice, clears stale locks, sets rollsUsed = 1, moves to IN_TURN, and clears undoSnapshot', () => {
    const preCommitScores = createEmptyScorecard();
    const stateWithStaleLocksAndUndo: AwaitingFirstRollState = {
      gameId: 'game-stale',
      phase: 'AWAITING_FIRST_ROLL',
      turn: 2,
      rollsUsed: 0,
      dice: [2, 2, 3, 4, 5],
      locked: [true, true, true, false, true],
      scores: buildScores({ aces: 2 }),
      undoSnapshot: {
        turn: 1,
        rollsUsed: 2,
        dice: [1, 1, 3, 4, 5],
        locked: [true, true, false, false, false],
        scores: preCommitScores,
      },
    };
    const { rng, getCallCount } = createSequenceRng([6, 5, 4, 3, 2]);

    const next = gameReducer(
      stateWithStaleLocksAndUndo,
      { type: 'ROLL_DICE' },
      rng,
    );

    expect(getCallCount()).toBe(5);
    expect(next).toEqual({
      gameId: 'game-stale',
      phase: 'IN_TURN',
      turn: 2,
      rollsUsed: 1,
      dice: [6, 5, 4, 3, 2],
      locked: [false, false, false, false, false],
      scores: buildScores({ aces: 2 }),
      undoSnapshot: null,
    });
  });
});

describe('IN_TURN locking & rolling', () => {
  it('preserves locked dice across rerolls and only calls rng for unlocked dice', () => {
    const initial = createInitialGameState('game-lock');
    const first = createSequenceRng([1, 2, 3, 4, 5]);
    let state = gameReducer(initial, { type: 'ROLL_DICE' }, first.rng);

    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 0 });
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 2 });
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 4 });
    expect(state.locked).toEqual([true, false, true, false, true]);

    const reroll = createSequenceRng([6, 6]);
    state = gameReducer(state, { type: 'ROLL_DICE' }, reroll.rng);

    expect(reroll.getCallCount()).toBe(2);
    expect(state.phase).toBe('IN_TURN');
    expect(state.rollsUsed).toBe(2);
    expect(state.dice).toEqual([1, 6, 3, 6, 5]);
    expect(state.locked).toEqual([true, false, true, false, true]);
    expect(state.undoSnapshot).toBeNull();
  });

  it('can unlock a previously locked die before rollsUsed reaches 3', () => {
    const initial = createInitialGameState('game-unlock');
    const { rng } = createSequenceRng([2, 2, 2, 2, 2]);
    let state = gameReducer(initial, { type: 'ROLL_DICE' }, rng);

    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 1 });
    expect(state.locked[1]).toBe(true);
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 1 });
    expect(state.locked[1]).toBe(false);
  });

  it('blocks ROLL_DICE when all 5 dice are locked', () => {
    const initial = createInitialGameState('game-all-locked');
    const { rng } = createSequenceRng([5, 5, 5, 5, 5]);
    let state = gameReducer(initial, { type: 'ROLL_DICE' }, rng);

    for (const index of [0, 1, 2, 3, 4] as const) {
      state = gameReducer(state, { type: 'TOGGLE_LOCK', index });
    }

    expect(canRollDice(state)).toBe(false);
    expect(canToggleLock(state)).toBe(true);

    const unusedRng = createSequenceRng([]);
    const afterRoll = gameReducer(state, { type: 'ROLL_DICE' }, unusedRng.rng);
    expect(afterRoll).toBe(state);
    expect(unusedRng.getCallCount()).toBe(0);
  });

  it('blocks both ROLL_DICE and TOGGLE_LOCK when rollsUsed === 3', () => {
    const initial = createInitialGameState('game-max-rolls');
    const r1 = createSequenceRng([1, 2, 3, 4, 5]);
    const r2 = createSequenceRng([6, 6, 6, 6, 6]);
    const r3 = createSequenceRng([1, 1, 1, 1, 1]);

    let state = gameReducer(initial, { type: 'ROLL_DICE' }, r1.rng);
    state = gameReducer(state, { type: 'ROLL_DICE' }, r2.rng);
    state = gameReducer(state, { type: 'ROLL_DICE' }, r3.rng);

    expect(state.rollsUsed).toBe(3);
    expect(canRollDice(state)).toBe(false);
    expect(canToggleLock(state)).toBe(false);

    const unusedRng = createSequenceRng([]);
    expect(gameReducer(state, { type: 'ROLL_DICE' }, unusedRng.rng)).toBe(
      state,
    );
    expect(gameReducer(state, { type: 'TOGGLE_LOCK', index: 0 })).toBe(state);
  });

  it('blocks UNDO_SCORE during IN_TURN', () => {
    const initial = createInitialGameState('game-no-undo-inturn');
    const { rng } = createSequenceRng([3, 3, 3, 4, 5]);
    const state = gameReducer(initial, { type: 'ROLL_DICE' }, rng);

    expect(canUndoScore(state)).toBe(false);
    expect(gameReducer(state, { type: 'UNDO_SCORE' })).toBe(state);
  });
});

describe('early commit & falsy-0 guard', () => {
  it('commits score at rollsUsed === 1, advances turn, resets locks & rollsUsed = 0, and records undoSnapshot', () => {
    const initial = createInitialGameState('game-early-commit');
    const { rng } = createSequenceRng([1, 2, 3, 4, 5]);
    let state = gameReducer(initial, { type: 'ROLL_DICE' }, rng);
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 0 });
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 4 });

    const committed = gameReducer(state, {
      type: 'COMMIT_SCORE',
      category: 'straight',
    });

    expect(committed.phase).toBe('AWAITING_FIRST_ROLL');
    expect(committed.turn).toBe(2);
    expect(committed.rollsUsed).toBe(0);
    expect(committed.locked).toEqual([false, false, false, false, false]);
    expect(committed.scores.straight).toBe(40);
    expect(committed.undoSnapshot).toEqual({
      turn: 1,
      rollsUsed: 1,
      dice: [1, 2, 3, 4, 5],
      locked: [true, false, false, false, true],
      scores: createEmptyScorecard(),
    });
  });

  it('strictly blocks committing to a category already scored 0', () => {
    const initial = createInitialGameState('game-falsy-zero');
    const r1 = createSequenceRng([1, 2, 3, 4, 6]);
    let state = gameReducer(initial, { type: 'ROLL_DICE' }, r1.rng);
    state = gameReducer(state, { type: 'COMMIT_SCORE', category: 'chase_off' });

    expect(state.scores.chase_off).toBe(0);

    const r2 = createSequenceRng([6, 6, 6, 6, 6]);
    state = gameReducer(state, { type: 'ROLL_DICE' }, r2.rng);
    const afterRecommit = gameReducer(state, {
      type: 'COMMIT_SCORE',
      category: 'chase_off',
    });

    expect(afterRecommit).toBe(state);
    expect(afterRecommit.scores.chase_off).toBe(0);
    expect(afterRecommit.turn).toBe(2);
    expect(afterRecommit.phase).toBe('IN_TURN');
  });
});

describe('valid 1-step Undo', () => {
  it('restores exact pre-commit state from AWAITING_FIRST_ROLL, clears undoSnapshot, blocks double-undo, and allows rerolling or picking another category', () => {
    const initial = createInitialGameState('game-undo-valid');
    const r1 = createSequenceRng([5, 5, 5, 2, 2]);
    let state = gameReducer(initial, { type: 'ROLL_DICE' }, r1.rng);
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 0 });
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 1 });
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 2 });

    const preCommit = state;
    const afterCommit = gameReducer(state, {
      type: 'COMMIT_SCORE',
      category: 'full_house',
    });
    expect(canUndoScore(afterCommit)).toBe(true);
    expect(afterCommit.scores.full_house).toBe(19);

    const afterUndo = gameReducer(afterCommit, { type: 'UNDO_SCORE' });
    expect(afterUndo).toEqual({
      ...preCommit,
      undoSnapshot: null,
    });
    expect(canUndoScore(afterUndo)).toBe(false);

    // Double-undo is blocked
    const afterDoubleUndo = gameReducer(afterUndo, { type: 'UNDO_SCORE' });
    expect(afterDoubleUndo).toBe(afterUndo);

    // Player can still reroll unlocked dice after undo
    const r2 = createSequenceRng([5, 5]);
    const afterReroll = gameReducer(afterUndo, { type: 'ROLL_DICE' }, r2.rng);
    expect(afterReroll.dice).toEqual([5, 5, 5, 5, 5]);
    expect(afterReroll.rollsUsed).toBe(2);

    // Player can pick a different category
    const afterOtherCommit = gameReducer(afterReroll, {
      type: 'COMMIT_SCORE',
      category: 'chase_off',
    });
    expect(afterOtherCommit.scores.chase_off).toBe(50);
    expect(afterOtherCommit.scores.full_house).toBeNull();
  });

  it('restores Turn 12 IN_TURN state from GAME_OVER and blocks double-undo', () => {
    const elevenFilled = buildScores({
      chase_off: 50,
      straight: 40,
      even_straight: 30,
      four_dice: 24,
      full_house: 22,
      choice: 18,
      six_beans: 24,
      five_beans: 15,
      four_beans: 12,
      three_beans: 9,
      two_beans: 4,
    });
    const turn12Start: AwaitingFirstRollState = {
      gameId: 'game-final-undo',
      phase: 'AWAITING_FIRST_ROLL',
      turn: 12,
      rollsUsed: 0,
      dice: [2, 2, 2, 2, 2],
      locked: [false, false, false, false, false],
      scores: elevenFilled,
      undoSnapshot: null,
    };

    const r1 = createSequenceRng([1, 1, 1, 2, 3]);
    let state: GameState = gameReducer(turn12Start, { type: 'ROLL_DICE' }, r1.rng);
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 0 });
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 1 });
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 2 });

    const preCommit = state;
    const gameOver = gameReducer(state, {
      type: 'COMMIT_SCORE',
      category: 'aces',
    });

    expect(gameOver.phase).toBe('GAME_OVER');
    expect(gameOver.turn).toBe(12);
    expect(gameOver.rollsUsed).toBe(0);
    expect(gameOver.scores.aces).toBe(3);
    expect(canUndoScore(gameOver)).toBe(true);

    // Non-undo gameplay actions are blocked in GAME_OVER
    expect(gameReducer(gameOver, { type: 'ROLL_DICE' })).toBe(gameOver);
    expect(gameReducer(gameOver, { type: 'TOGGLE_LOCK', index: 0 })).toBe(
      gameOver,
    );
    expect(gameReducer(gameOver, { type: 'COMMIT_SCORE', category: 'aces' })).toBe(
      gameOver,
    );

    const undone = gameReducer(gameOver, { type: 'UNDO_SCORE' });
    expect(undone).toEqual({
      ...preCommit,
      undoSnapshot: null,
    });
    expect(undone.phase).toBe('IN_TURN');
    expect(undone.turn).toBe(12);
    expect(undone.scores.aces).toBeNull();
    expect(canUndoScore(undone)).toBe(false);
    expect(gameReducer(undone, { type: 'UNDO_SCORE' })).toBe(undone);
  });
});

describe('anti-save-scum Undo red lines & NEW_GAME', () => {
  it('clears undoSnapshot and blocks UNDO_SCORE after first ROLL_DICE of the next turn', () => {
    const initial = createInitialGameState('game-antiscum-firstroll');
    const r1 = createSequenceRng([6, 6, 6, 6, 1]);
    let state = gameReducer(initial, { type: 'ROLL_DICE' }, r1.rng);
    state = gameReducer(state, { type: 'COMMIT_SCORE', category: 'four_dice' });
    expect(state.undoSnapshot).not.toBeNull();

    const r2 = createSequenceRng([1, 2, 3, 4, 5]);
    state = gameReducer(state, { type: 'ROLL_DICE' }, r2.rng);

    expect(state.undoSnapshot).toBeNull();
    expect(canUndoScore(state)).toBe(false);
    expect(gameReducer(state, { type: 'UNDO_SCORE' })).toBe(state);
  });

  it('clears undoSnapshot and blocks UNDO_SCORE after reroll within a turn (even if undoSnapshot was tampered/present)', () => {
    const stateWithSnapshot = {
      gameId: 'game-antiscum-reroll',
      phase: 'IN_TURN' as const,
      turn: 2 as const,
      rollsUsed: 1 as const,
      dice: [2, 3, 4, 5, 6] as Dice,
      locked: [true, false, false, false, false] as DiceLocks,
      scores: buildScores({ aces: 1 }),
      undoSnapshot: {
        turn: 1 as const,
        rollsUsed: 1 as const,
        dice: [1, 2, 3, 4, 5] as Dice,
        locked: [false, false, false, false, false] as DiceLocks,
        scores: createEmptyScorecard(),
      },
    };
    const r2 = createSequenceRng([6, 6, 6, 6]);
    const afterReroll = gameReducer(
      stateWithSnapshot,
      { type: 'ROLL_DICE' },
      r2.rng,
    );

    expect(afterReroll.undoSnapshot).toBeNull();
    expect(canUndoScore(afterReroll)).toBe(false);
    expect(gameReducer(afterReroll, { type: 'UNDO_SCORE' })).toBe(afterReroll);
  });

  it('resets cleanly on NEW_GAME from GAME_OVER with new gameId and blocks UNDO_SCORE', () => {
    const gameOver: GameState = {
      gameId: 'old-game-id',
      phase: 'GAME_OVER',
      turn: 12,
      rollsUsed: 0,
      dice: [6, 6, 6, 6, 6],
      locked: [false, false, false, false, false],
      scores: buildScores({
        chase_off: 50,
        straight: 40,
        even_straight: 30,
        four_dice: 30,
        full_house: 30,
        choice: 30,
        six_beans: 30,
        five_beans: 25,
        four_beans: 20,
        three_beans: 15,
        two_beans: 10,
        aces: 5,
      }),
      undoSnapshot: {
        turn: 12,
        rollsUsed: 1,
        dice: [6, 6, 6, 6, 6],
        locked: [false, false, false, false, false],
        scores: buildScores({
          chase_off: 50,
          straight: 40,
          even_straight: 30,
          four_dice: 30,
          full_house: 30,
          choice: 30,
          six_beans: 30,
          five_beans: 25,
          four_beans: 20,
          three_beans: 15,
          two_beans: 10,
        }),
      },
    };

    const next = gameReducer(
      gameOver,
      { type: 'NEW_GAME' },
      undefined,
      createIdSequence(['new-game-id']),
    );

    expect(next.gameId).toBe('new-game-id');
    expect(next.gameId).not.toBe(gameOver.gameId);
    expect(next.phase).toBe('AWAITING_FIRST_ROLL');
    expect(next.turn).toBe(1);
    expect(next.rollsUsed).toBe(0);
    expect(next.dice).toEqual([1, 1, 1, 1, 1]);
    expect(next.locked).toEqual([false, false, false, false, false]);
    expect(next.scores).toEqual(createEmptyScorecard());
    expect(next.undoSnapshot).toBeNull();
    expect(canUndoScore(next)).toBe(false);
    expect(gameReducer(next, { type: 'UNDO_SCORE' })).toBe(next);
  });

  it('resets cleanly on NEW_GAME mid-game from AWAITING_FIRST_ROLL', () => {
    const midGameAwait: AwaitingFirstRollState = {
      gameId: 'mid-await-1',
      phase: 'AWAITING_FIRST_ROLL',
      turn: 4,
      rollsUsed: 0,
      dice: [3, 4, 5, 6, 6],
      locked: [false, false, false, false, false],
      scores: buildScores({ straight: 40, aces: 2, two_beans: 6 }),
      undoSnapshot: {
        turn: 3,
        rollsUsed: 2,
        dice: [3, 4, 5, 6, 6],
        locked: [false, false, false, true, true],
        scores: buildScores({ straight: 40, aces: 2 }),
      },
    };

    const next = gameReducer(midGameAwait, {
      type: 'NEW_GAME',
      gameId: 'mid-await-2',
    });

    expect(next).toEqual(createInitialGameState('mid-await-2'));
    expect(next.gameId).not.toBe(midGameAwait.gameId);
    expect(next.undoSnapshot).toBeNull();
    expect(canUndoScore(next)).toBe(false);
  });

  it('resets cleanly on NEW_GAME mid-game from IN_TURN', () => {
    const initial = createInitialGameState('mid-inturn-1');
    const r1 = createSequenceRng([4, 4, 4, 2, 1]);
    let state = gameReducer(initial, { type: 'ROLL_DICE' }, r1.rng);
    state = gameReducer(state, { type: 'COMMIT_SCORE', category: 'four_beans' });
    const r2 = createSequenceRng([6, 6, 5, 5, 3]);
    state = gameReducer(state, { type: 'ROLL_DICE' }, r2.rng);
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 0 });
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 1 });

    expect(state.phase).toBe('IN_TURN');
    expect(state.scores.four_beans).toBe(12);

    const next = gameReducer(
      state,
      { type: 'NEW_GAME' },
      undefined,
      createIdSequence(['mid-inturn-2']),
    );

    expect(next).toEqual(createInitialGameState('mid-inturn-2'));
    expect(next.gameId).not.toBe(state.gameId);
    expect(next.undoSnapshot).toBeNull();
    expect(next.locked).toEqual([false, false, false, false, false]);
  });
});

describe('deep-copy safety', () => {
  it('never shares mutable references between undoSnapshot and subsequent or restored state', () => {
    const initial = createInitialGameState('game-deepcopy');
    const r1 = createSequenceRng([2, 2, 5, 5, 1]);
    let state = gameReducer(initial, { type: 'ROLL_DICE' }, r1.rng);
    state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 0 });

    const committed = gameReducer(state, {
      type: 'COMMIT_SCORE',
      category: 'choice',
    });
    const snapshot = committed.undoSnapshot;
    expect(snapshot).not.toBeNull();
    if (!snapshot) return;

    // References must be distinct from the committed state
    expect(snapshot.dice).not.toBe(committed.dice);
    expect(snapshot.locked).not.toBe(committed.locked);
    expect(snapshot.scores).not.toBe(committed.scores);

    // Subsequent mutations in state do not alter snapshot
    const r2 = createSequenceRng([6, 6, 6, 6, 6]);
    let progressed = gameReducer(committed, { type: 'ROLL_DICE' }, r2.rng);
    progressed = gameReducer(progressed, { type: 'TOGGLE_LOCK', index: 2 });
    progressed = gameReducer(progressed, {
      type: 'COMMIT_SCORE',
      category: 'chase_off',
    });
    expect(snapshot.dice).toEqual([2, 2, 5, 5, 1]);
    expect(snapshot.locked).toEqual([true, false, false, false, false]);
    expect(snapshot.scores.choice).toBeNull();
    expect(snapshot.scores.chase_off).toBeNull();
    expect(progressed.scores.chase_off).toBe(50);

    // Restoring from snapshot also clones references
    const restored = gameReducer(committed, { type: 'UNDO_SCORE' });
    expect(restored.dice).not.toBe(snapshot.dice);
    expect(restored.locked).not.toBe(snapshot.locked);
    expect(restored.scores).not.toBe(snapshot.scores);

    // Even forced external mutation on restored state cannot mutate snapshot
    Reflect.set(restored.dice, 0, 6);
    Reflect.set(restored.locked, 0, false);
    (restored.scores as Record<CategoryId, number | null>).choice = 99;

    expect(snapshot.dice).toEqual([2, 2, 5, 5, 1]);
    expect(snapshot.locked).toEqual([true, false, false, false, false]);
    expect(snapshot.scores.choice).toBeNull();
  });
});

describe('full 12-turn playthrough', () => {
  it('completes all 12 categories and transitions cleanly to GAME_OVER with exact total score (315 theoretical max)', () => {
    const plan: ReadonlyArray<{
      dice: readonly [DieValue, DieValue, DieValue, DieValue, DieValue];
      category: CategoryId;
      expectedScore: number;
    }> = [
      { dice: [6, 6, 6, 6, 6], category: 'chase_off', expectedScore: 50 },
      { dice: [5, 3, 1, 4, 2], category: 'straight', expectedScore: 40 },
      { dice: [2, 6, 4, 3, 5], category: 'even_straight', expectedScore: 30 },
      { dice: [6, 6, 6, 6, 6], category: 'four_dice', expectedScore: 30 },
      { dice: [6, 6, 6, 6, 6], category: 'full_house', expectedScore: 30 },
      { dice: [6, 6, 6, 6, 6], category: 'choice', expectedScore: 30 },
      { dice: [6, 6, 6, 6, 6], category: 'six_beans', expectedScore: 30 },
      { dice: [5, 5, 5, 5, 5], category: 'five_beans', expectedScore: 25 },
      { dice: [4, 4, 4, 4, 4], category: 'four_beans', expectedScore: 20 },
      { dice: [3, 3, 3, 3, 3], category: 'three_beans', expectedScore: 15 },
      { dice: [2, 2, 2, 2, 2], category: 'two_beans', expectedScore: 10 },
      { dice: [1, 1, 1, 1, 1], category: 'aces', expectedScore: 5 },
    ];

    let state: GameState = createInitialGameState('perfect-game');

    plan.forEach((step, idx) => {
      const { rng } = createSequenceRng(step.dice);
      expect(state.phase).toBe('AWAITING_FIRST_ROLL');
      expect(state.turn).toBe(idx + 1);

      state = gameReducer(state, { type: 'ROLL_DICE' }, rng);
      expect(state.phase).toBe('IN_TURN');
      expect(state.rollsUsed).toBe(1);

      state = gameReducer(state, {
        type: 'COMMIT_SCORE',
        category: step.category,
      });
      expect(state.scores[step.category]).toBe(step.expectedScore);
    });

    expect(state.phase).toBe('GAME_OVER');
    expect(state.turn).toBe(12);
    expect(state.rollsUsed).toBe(0);
    expect(state.locked).toEqual([false, false, false, false, false]);
    expect(state.undoSnapshot).not.toBeNull();
    expect(scorecardToBitmask(state.scores)).toBe(4095);
    expect(getTotalScore(state.scores)).toBe(315);
  });
});
