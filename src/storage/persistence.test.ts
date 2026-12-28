import { describe, expect, it, vi } from 'vitest';
import {
  createInitialGameState,
  gameReducer,
} from '../engine/gameReducer';
import { getTotalScore } from '../engine/scoring';
import {
  CATEGORY_ORDER,
  type CategoryId,
  type Dice,
  type GameOverState,
  type GameState,
  type RngFn,
  type Scorecard,
} from '../engine/types';
import {
  CURRENT_GAME_STORAGE_KEY,
  HISTORY_STORAGE_KEY,
  MAX_HISTORY_ENTRIES,
  STORAGE_SCHEMA_VERSION,
  clearCurrentGame,
  clearHistory,
  createEmptyHistory,
  loadCurrentGame,
  loadHistory,
  recordCompletedGame,
  removeCompletedGame,
  saveCurrentGame,
  type StorageLike,
} from './persistence';

interface MockStorage extends StorageLike {
  readonly data: Map<string, string>;
}

function createMemoryStorage(
  initialEntries?: Record<string, string>,
): MockStorage {
  const data = new Map<string, string>(
    initialEntries ? Object.entries(initialEntries) : undefined,
  );
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
}

function makeFixedRng(dice: Dice): RngFn {
  let index = 0;
  return () => {
    const die = dice[index % 5] ?? 1;
    index += 1;
    return (die - 0.5) / 6;
  };
}

function rollWithDice(state: GameState, dice: Dice): GameState {
  return gameReducer(state, { type: 'ROLL_DICE' }, makeFixedRng(dice));
}

function createCompletedGame(
  gameId: string,
  turn12Commit: CategoryId = 'aces',
  dicePerTurn: readonly Dice[] = [],
): GameOverState {
  const defaultDice: Dice = [6, 6, 6, 6, 6];
  const commitOrder: readonly CategoryId[] = [
    ...CATEGORY_ORDER.filter((category) => category !== turn12Commit),
    turn12Commit,
  ];

  let state: GameState = createInitialGameState(gameId);
  for (let i = 0; i < commitOrder.length; i += 1) {
    const category = commitOrder[i];
    if (category === undefined) break;
    const dice = dicePerTurn[i] ?? defaultDice;
    state = rollWithDice(state, dice);
    state = gameReducer(state, { type: 'COMMIT_SCORE', category });
  }

  if (state.phase !== 'GAME_OVER') {
    throw new Error(`Expected GAME_OVER, got ${state.phase}`);
  }
  return state;
}

function createZeroScoreCompletedGame(gameId: string): GameOverState {
  const turnDice: readonly Dice[] = [
    [1, 2, 3, 4, 6], // chase_off -> 0
    [1, 2, 3, 4, 6], // straight -> 0
    [1, 2, 3, 4, 6], // even_straight -> 0
    [1, 2, 3, 4, 6], // four_dice -> 0
    [1, 2, 3, 4, 6], // full_house -> 0
    [1, 2, 3, 4, 6], // choice -> 0
    [1, 1, 1, 1, 1], // six_beans -> 0
    [1, 1, 1, 1, 1], // five_beans -> 0
    [1, 1, 1, 1, 1], // four_beans -> 0
    [1, 1, 1, 1, 1], // three_beans -> 0
    [1, 1, 1, 1, 1], // two_beans -> 0
    [2, 2, 2, 2, 2], // aces -> 0
  ];
  return createCompletedGame(gameId, 'aces', turnDice);
}

function buildValidScorecard(overrides: Partial<Scorecard> = {}): Scorecard {
  return {
    chase_off: 50,
    straight: 40,
    even_straight: 30,
    four_dice: 24,
    full_house: 22,
    choice: 18,
    six_beans: 18,
    five_beans: 15,
    four_beans: 12,
    three_beans: 9,
    two_beans: 6,
    aces: 3,
    ...overrides,
  };
}

describe('persistence service', () => {
  describe('active game save/load', () => {
    it('returns null when no active game is stored', () => {
      const storage = createMemoryStorage();
      expect(loadCurrentGame(storage)).toBeNull();
    });

    it('round-trips AWAITING_FIRST_ROLL without undoSnapshot', () => {
      const storage = createMemoryStorage();
      const initial = createInitialGameState('game-initial');

      expect(saveCurrentGame(initial, storage)).toBe(true);
      expect(storage.data.has(CURRENT_GAME_STORAGE_KEY)).toBe(true);

      const loaded = loadCurrentGame(storage);
      expect(loaded).toEqual(initial);
    });

    it('round-trips IN_TURN with locked dice and 0-point vs null fidelity', () => {
      const storage = createMemoryStorage();
      let state: GameState = createInitialGameState('game-in-turn');
      // Commit straight as 0 (invalid [1,2,3,4,6]) so we have explicit 0 vs null
      state = rollWithDice(state, [1, 2, 3, 4, 6]);
      state = gameReducer(state, { type: 'COMMIT_SCORE', category: 'straight' });
      // Next turn: roll 6s and lock dice 0 and 4
      state = rollWithDice(state, [6, 2, 3, 4, 6]);
      state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 0 });
      state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 4 });

      expect(state.phase).toBe('IN_TURN');
      expect(state.scores.straight).toBe(0);
      expect(state.scores.chase_off).toBeNull();

      expect(saveCurrentGame(state, storage)).toBe(true);
      const loaded = loadCurrentGame(storage);
      expect(loaded).toEqual(state);
      expect(loaded?.scores.straight).toBe(0);
      expect(loaded?.scores.chase_off).toBeNull();
    });

    it('round-trips AWAITING_FIRST_ROLL with non-null undoSnapshot', () => {
      const storage = createMemoryStorage();
      let state: GameState = createInitialGameState('game-with-undo');
      state = rollWithDice(state, [5, 5, 5, 5, 5]);
      state = gameReducer(state, { type: 'TOGGLE_LOCK', index: 1 });
      state = gameReducer(state, { type: 'COMMIT_SCORE', category: 'chase_off' });

      expect(state.phase).toBe('AWAITING_FIRST_ROLL');
      expect(state.turn).toBe(2);
      expect(state.undoSnapshot).not.toBeNull();

      expect(saveCurrentGame(state, storage)).toBe(true);
      const loaded = loadCurrentGame(storage);
      expect(loaded).toEqual(state);
      expect(loaded?.undoSnapshot).toEqual(state.undoSnapshot);
    });

    it('round-trips GAME_OVER with non-null undoSnapshot and 0-point categories', () => {
      const storage = createMemoryStorage();
      const gameOver = createZeroScoreCompletedGame('game-over-zero');

      expect(getTotalScore(gameOver.scores)).toBe(0);
      expect(gameOver.undoSnapshot).not.toBeNull();
      expect(saveCurrentGame(gameOver, storage)).toBe(true);

      const loaded = loadCurrentGame(storage);
      expect(loaded).toEqual(gameOver);
      expect(loaded?.phase).toBe('GAME_OVER');
      expect(loaded?.undoSnapshot).toEqual(gameOver.undoSnapshot);
    });

    it('clears active game via clearCurrentGame', () => {
      const storage = createMemoryStorage();
      saveCurrentGame(createInitialGameState('game-clear'), storage);
      expect(clearCurrentGame(storage)).toBe(true);
      expect(storage.data.has(CURRENT_GAME_STORAGE_KEY)).toBe(false);
      expect(loadCurrentGame(storage)).toBeNull();
    });

    it('returns deep clones so mutating loaded objects does not affect stored state', () => {
      const storage = createMemoryStorage();
      const initial = createInitialGameState('game-clone');
      saveCurrentGame(initial, storage);

      const loaded = loadCurrentGame(storage);
      expect(loaded).not.toBeNull();
      if (loaded !== null) {
        Reflect.set(loaded.dice, 0, 6);
        Reflect.set(loaded.scores, 'aces', 5);
      }

      const reloaded = loadCurrentGame(storage);
      expect(reloaded).toEqual(initial);
    });
  });

  describe('history & bestScore', () => {
    it('returns empty history by default', () => {
      const storage = createMemoryStorage();
      expect(loadHistory(storage)).toEqual(createEmptyHistory());
      expect(loadHistory(storage).bestScore).toBeNull();
    });

    it('records completed games newest-first with exact record fields', () => {
      const storage = createMemoryStorage();
      const g1 = createCompletedGame('g1');
      const g2 = createZeroScoreCompletedGame('g2');

      recordCompletedGame(g1, {
        completedAt: '2026-01-01T00:00:00.000Z',
        storage,
      });
      const history = recordCompletedGame(g2, {
        completedAt: '2026-01-02T00:00:00.000Z',
        storage,
      });

      expect(history.entries).toHaveLength(2);
      expect(history.entries[0]).toEqual({
        gameId: 'g2',
        totalScore: 0,
        completedAt: '2026-01-02T00:00:00.000Z',
        scorecard: g2.scores,
      });
      expect(history.entries[1]).toEqual({
        gameId: 'g1',
        totalScore: getTotalScore(g1.scores),
        completedAt: '2026-01-01T00:00:00.000Z',
        scorecard: g1.scores,
      });
      expect(history.bestScore).toBe(getTotalScore(g1.scores));
      expect(loadHistory(storage)).toEqual(history);
    });

    it('distinguishes all-zero bestScore (0) from empty history (null)', () => {
      const storage = createMemoryStorage();
      const zeroGame = createZeroScoreCompletedGame('zero-only');

      const history = recordCompletedGame(zeroGame, {
        completedAt: '2026-01-01T00:00:00.000Z',
        storage,
      });

      expect(history.bestScore).toBe(0);
      expect(loadHistory(storage).bestScore).toBe(0);
    });

    it('keeps only the latest 10 entries and preserves all-time bestScore after aging out', () => {
      const storage = createMemoryStorage();
      // First game: high score using all 6s
      const highScoreGame = createCompletedGame('high-game');
      const highScore = getTotalScore(highScoreGame.scores);
      recordCompletedGame(highScoreGame, {
        completedAt: '2026-01-01T00:00:00.000Z',
        storage,
      });

      // Next 10 games: all 0 points -> pushes high-game out of the 10-entry window
      for (let i = 1; i <= MAX_HISTORY_ENTRIES; i += 1) {
        const zeroGame = createZeroScoreCompletedGame(`zero-${i}`);
        recordCompletedGame(zeroGame, {
          completedAt: `2026-01-${String(i + 1).padStart(2, '0')}T00:00:00.000Z`,
          storage,
        });
      }

      const history = loadHistory(storage);
      expect(history.entries).toHaveLength(MAX_HISTORY_ENTRIES);
      expect(history.entries[0]?.gameId).toBe('zero-10');
      expect(history.entries[9]?.gameId).toBe('zero-1');
      expect(history.entries.some((entry) => entry.gameId === 'high-game')).toBe(
        false,
      );
      expect(history.bestScore).toBe(highScore);
    });

    it('clears history via clearHistory', () => {
      const storage = createMemoryStorage();
      recordCompletedGame(createCompletedGame('g1'), {
        completedAt: '2026-01-01T00:00:00.000Z',
        storage,
      });

      expect(clearHistory(storage)).toBe(true);
      expect(storage.data.has(HISTORY_STORAGE_KEY)).toBe(false);
      expect(loadHistory(storage)).toEqual(createEmptyHistory());
    });
  });

  describe('turn-12 undo gameId deduplication', () => {
    it('replaces existing entry with same gameId without duplicates and recalculates bestScore accurately', () => {
      const storage = createMemoryStorage();

      // Baseline earlier game with score 150 (all 6s only in beans/etc. -> use custom known dice)
      const baseline = createCompletedGame('baseline', 'aces', [
        [1, 1, 1, 1, 1], // chase_off 50
        [1, 2, 3, 4, 6], // straight 0
        [1, 2, 3, 4, 6], // even_straight 0
        [1, 1, 1, 1, 1], // four_dice 5
        [1, 1, 1, 1, 1], // full_house 5
        [1, 1, 1, 1, 1], // choice 5
        [6, 6, 6, 6, 6], // six_beans 30
        [5, 5, 5, 5, 5], // five_beans 25
        [4, 4, 4, 4, 4], // four_beans 20
        [3, 3, 3, 3, 3], // three_beans 15
        [2, 2, 2, 2, 2], // two_beans 10
        [1, 1, 1, 1, 1], // aces 5 -> total 170
      ]);
      const baselineScore = getTotalScore(baseline.scores);
      recordCompletedGame(baseline, {
        completedAt: '2026-01-01T00:00:00.000Z',
        storage,
      });

      // Turn-12 commit #1: finish game-undo with a NEW personal best using [6,6,6,6,6] on chase_off (50)
      const turn12Dice: Dice = [6, 6, 6, 6, 6];
      const firstFinish = createCompletedGame('game-undo', 'chase_off', [
        [1, 2, 3, 4, 6], // straight 0
        [1, 2, 3, 4, 6], // even_straight 0
        [6, 6, 6, 6, 6], // four_dice 30
        [6, 6, 6, 6, 6], // full_house 30
        [6, 6, 6, 6, 6], // choice 30
        [6, 6, 6, 6, 6], // six_beans 30
        [5, 5, 5, 5, 5], // five_beans 25
        [4, 4, 4, 4, 4], // four_beans 20
        [3, 3, 3, 3, 3], // three_beans 15
        [2, 2, 2, 2, 2], // two_beans 10
        [1, 1, 1, 1, 1], // aces 5
        turn12Dice, // chase_off 50 -> total 245
      ]);
      const firstScore = getTotalScore(firstFinish.scores);
      expect(firstScore).toBeGreaterThan(baselineScore);

      const afterFirst = recordCompletedGame(firstFinish, {
        completedAt: '2026-01-02T00:00:00.000Z',
        storage,
      });
      expect(afterFirst.bestScore).toBe(firstScore);

      // Simulate UNDO_SCORE from GAME_OVER then commit a 0-point category (wait: only chase_off left;
      // simulate Turn-12 with 2 categories left -> or undo chase_off? Actually use straight vs even_straight?
      // Better: commit straight on turn 12 with 40, undo, commit aces on turn 12? No, commit same category isn't
      // different score unless dice changed; in real flow only 1 category left at Turn 12 — wait:
      // UNDO_SCORE restores Turn 12 pre-commit with rollsUsed=1, so player could reroll (if <3) and score lower!)
      const undone = gameReducer(firstFinish, { type: 'UNDO_SCORE' });
      expect(undone.phase).toBe('IN_TURN');
      const rerolled = rollWithDice(undone, [1, 2, 3, 4, 6]);
      const secondFinish = gameReducer(rerolled, {
        type: 'COMMIT_SCORE',
        category: 'chase_off',
      });
      expect(secondFinish.phase).toBe('GAME_OVER');
      if (secondFinish.phase !== 'GAME_OVER') return;

      const secondScore = getTotalScore(secondFinish.scores);
      expect(secondScore).toBe(firstScore - 50);

      // Record secondFinish WITHOUT calling removeCompletedGame first
      const afterSecond = recordCompletedGame(secondFinish, {
        completedAt: '2026-01-02T00:01:00.000Z',
        storage,
      });

      const matching = afterSecond.entries.filter(
        (entry) => entry.gameId === 'game-undo',
      );
      expect(matching).toHaveLength(1);
      expect(afterSecond.entries).toHaveLength(2);
      expect(afterSecond.entries[0]?.gameId).toBe('game-undo');
      expect(afterSecond.entries[0]?.totalScore).toBe(secondScore);
      expect(afterSecond.entries[0]?.completedAt).toBe(
        '2026-01-02T00:01:00.000Z',
      );
      // Since 245 was undone and replaced by 195 (> 170 baseline), bestScore must drop to 195!
      expect(afterSecond.bestScore).toBe(Math.max(baselineScore, secondScore));
    });

    it('drops bestScore back to baseline (or aged-out archivedBestScore) when removeCompletedGame is called on undo', () => {
      const storage = createMemoryStorage();
      const agedOutHigh = createCompletedGame('aged-high'); // all 6s
      const agedOutHighScore = getTotalScore(agedOutHigh.scores);
      recordCompletedGame(agedOutHigh, {
        completedAt: '2026-01-01T00:00:00.000Z',
        storage,
      });

      // Push aged-high out with 10 zero games
      for (let i = 1; i <= MAX_HISTORY_ENTRIES; i += 1) {
        recordCompletedGame(createZeroScoreCompletedGame(`zero-${i}`), {
          completedAt: `2026-01-${String(i + 1).padStart(2, '0')}T00:00:00.000Z`,
          storage,
        });
      }

      // Now finish a game with score 315 (theoretical max)
      const perfect = createCompletedGame('perfect', 'aces', [
        [6, 6, 6, 6, 6], // chase_off 50
        [1, 2, 3, 4, 5], // straight 40
        [2, 3, 4, 5, 6], // even_straight 30
        [6, 6, 6, 6, 6], // four_dice 30
        [6, 6, 6, 6, 6], // full_house 30
        [6, 6, 6, 6, 6], // choice 30
        [6, 6, 6, 6, 6], // six_beans 30
        [5, 5, 5, 5, 5], // five_beans 25
        [4, 4, 4, 4, 4], // four_beans 20
        [3, 3, 3, 3, 3], // three_beans 15
        [2, 2, 2, 2, 2], // two_beans 10
        [1, 1, 1, 1, 1], // aces 5 -> 315
      ]);
      expect(getTotalScore(perfect.scores)).toBe(315);

      const withPerfect = recordCompletedGame(perfect, {
        completedAt: '2026-02-01T00:00:00.000Z',
        storage,
      });
      expect(withPerfect.bestScore).toBe(315);

      // Remove on undo -> bestScore reverts to agedOutHighScore (NOT 315, NOT 0)
      const afterUndo = removeCompletedGame('perfect', storage);
      expect(afterUndo.entries.some((e) => e.gameId === 'perfect')).toBe(false);
      expect(afterUndo.bestScore).toBe(agedOutHighScore);

      // Removing a nonexistent gameId is a safe no-op
      const unchanged = removeCompletedGame('does-not-exist', storage);
      expect(unchanged).toEqual(afterUndo);
    });

    it('re-recording an existing gameId when history is full (10 entries) moves it to front without evicting the 10th entry', () => {
      const storage = createMemoryStorage();
      for (let i = 1; i <= MAX_HISTORY_ENTRIES; i += 1) {
        recordCompletedGame(createZeroScoreCompletedGame(`g-${i}`), {
          completedAt: `2026-01-${String(i).padStart(2, '0')}T00:00:00.000Z`,
          storage,
        });
      }

      const before = loadHistory(storage);
      expect(before.entries).toHaveLength(MAX_HISTORY_ENTRIES);
      expect(before.entries.map((e) => e.gameId)).toEqual([
        'g-10',
        'g-9',
        'g-8',
        'g-7',
        'g-6',
        'g-5',
        'g-4',
        'g-3',
        'g-2',
        'g-1',
      ]);

      // Update an existing entry (g-10, and also verify a middle entry like g-5)
      const updatedG5 = createCompletedGame('g-5');
      const after = recordCompletedGame(updatedG5, {
        completedAt: '2026-01-20T00:00:00.000Z',
        storage,
      });

      expect(after.entries).toHaveLength(MAX_HISTORY_ENTRIES);
      expect(after.entries.map((e) => e.gameId)).toEqual([
        'g-5',
        'g-10',
        'g-9',
        'g-8',
        'g-7',
        'g-6',
        'g-4',
        'g-3',
        'g-2',
        'g-1',
      ]);
      // The 10th entry (g-1) MUST still be present
      expect(after.entries[9]?.gameId).toBe('g-1');
    });
  });

  describe('corruption & schema validation fallback', () => {
    const validGame = createInitialGameState('valid-id');

    const invalidCurrentGamePayloads: readonly {
      name: string;
      raw: string;
    }[] = [
      { name: 'malformed JSON', raw: '{not valid json' },
      { name: 'non-object JSON (string)', raw: JSON.stringify('hello') },
      { name: 'non-object JSON (array)', raw: JSON.stringify([1, 2, 3]) },
      { name: 'non-object JSON (null)', raw: 'null' },
      {
        name: 'missing version',
        raw: JSON.stringify({ state: validGame }),
      },
      {
        name: 'wrong version',
        raw: JSON.stringify({ version: 2, state: validGame }),
      },
      {
        name: 'invalid phase',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: { ...validGame, phase: 'PAUSED' },
        }),
      },
      {
        name: 'dice length !== 5',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: { ...validGame, dice: [1, 2, 3, 4] },
        }),
      },
      {
        name: 'dice value outside 1..6 (0)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: { ...validGame, dice: [0, 2, 3, 4, 5] },
        }),
      },
      {
        name: 'dice value outside 1..6 (7)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: { ...validGame, dice: [1, 2, 3, 4, 7] },
        }),
      },
      {
        name: 'dice value float',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: { ...validGame, dice: [1.5, 2, 3, 4, 5] },
        }),
      },
      {
        name: 'invalid rollsUsed for AWAITING_FIRST_ROLL',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: { ...validGame, phase: 'AWAITING_FIRST_ROLL', rollsUsed: 2 },
        }),
      },
      {
        name: 'invalid rollsUsed for IN_TURN (0)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: { ...validGame, phase: 'IN_TURN', rollsUsed: 0 },
        }),
      },
      {
        name: 'IN_TURN with non-null undoSnapshot',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: {
            ...validGame,
            phase: 'IN_TURN',
            rollsUsed: 1,
            undoSnapshot: {
              turn: 1,
              rollsUsed: 1,
              dice: [1, 2, 3, 4, 5],
              locked: [false, false, false, false, false],
              scores: validGame.scores,
            },
          },
        }),
      },
      {
        name: 'missing category key in scores',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: {
            ...validGame,
            scores: (() => {
              const copy: Partial<Scorecard> = { ...validGame.scores };
              delete copy.aces;
              return copy;
            })(),
          },
        }),
      },
      {
        name: 'extra invalid category key in scores',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: {
            ...validGame,
            scores: { ...validGame.scores, three_of_a_kind: 12 },
          },
        }),
      },
      {
        name: 'out-of-range category score (aces: 6)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: {
            ...validGame,
            turn: 2,
            scores: { ...validGame.scores, aces: 6 },
          },
        }),
      },
      {
        name: 'invalid fixed category score (chase_off: 25)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: {
            ...validGame,
            turn: 2,
            scores: { ...validGame.scores, chase_off: 25 },
          },
        }),
      },
      {
        name: 'non-multiple bean score (six_beans: 7)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: {
            ...validGame,
            turn: 2,
            scores: { ...validGame.scores, six_beans: 7 },
          },
        }),
      },
      {
        name: 'negative score',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: {
            ...validGame,
            turn: 2,
            scores: { ...validGame.scores, four_dice: -5 },
          },
        }),
      },
      {
        name: 'NaN serialized as null in wrong type (string NaN)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: {
            ...validGame,
            turn: 2,
            scores: { ...validGame.scores, aces: 'NaN' },
          },
        }),
      },
      {
        name: 'corrupted undoSnapshot (bad dice)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: {
            ...validGame,
            turn: 2,
            scores: { ...validGame.scores, chase_off: 50 },
            undoSnapshot: {
              turn: 1,
              rollsUsed: 1,
              dice: [9, 2, 3, 4, 5],
              locked: [false, false, false, false, false],
              scores: validGame.scores,
            },
          },
        }),
      },
      {
        name: 'GAME_OVER with incomplete scorecard',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: {
            ...validGame,
            phase: 'GAME_OVER',
            turn: 12,
            rollsUsed: 0,
          },
        }),
      },
      {
        name: 'AWAITING_FIRST_ROLL turn 1 with non-null undoSnapshot',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          state: {
            ...validGame,
            turn: 1,
            undoSnapshot: {
              turn: 1,
              rollsUsed: 1,
              dice: [1, 1, 1, 1, 1],
              locked: [false, false, false, false, false],
              scores: validGame.scores,
            },
          },
        }),
      },
    ];

    it.each(invalidCurrentGamePayloads)(
      'discards corrupted currentGame key and returns null for $name',
      ({ raw }) => {
        const storage = createMemoryStorage({
          [CURRENT_GAME_STORAGE_KEY]: raw,
        });

        expect(() => loadCurrentGame(storage)).not.toThrow();
        expect(loadCurrentGame(storage)).toBeNull();
        expect(storage.data.has(CURRENT_GAME_STORAGE_KEY)).toBe(false);
      },
    );

    const validScorecard = buildValidScorecard();
    const validTotal = getTotalScore(validScorecard);
    const validEntry = {
      gameId: 'h1',
      totalScore: validTotal,
      completedAt: '2026-01-01T00:00:00.000Z',
      scorecard: validScorecard,
    };

    const invalidHistoryPayloads: readonly { name: string; raw: string }[] = [
      { name: 'malformed JSON', raw: '{{{broken' },
      { name: 'non-object JSON', raw: '42' },
      {
        name: 'wrong version',
        raw: JSON.stringify({
          version: 99,
          bestScore: null,
          archivedBestScore: null,
          entries: [],
        }),
      },
      {
        name: 'bestScore out of range (316)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          bestScore: 316,
          archivedBestScore: 316,
          entries: [],
        }),
      },
      {
        name: 'bestScore negative (-1)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          bestScore: -1,
          archivedBestScore: -1,
          entries: [],
        }),
      },
      {
        name: 'archivedBestScore out of range (316)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          bestScore: 316,
          archivedBestScore: 316,
          entries: [validEntry],
        }),
      },
      {
        name: 'archivedBestScore non-integer (100.5)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          bestScore: validTotal,
          archivedBestScore: 100.5,
          entries: [validEntry],
        }),
      },
      {
        name: 'archivedBestScore invalid type (string)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          bestScore: validTotal,
          archivedBestScore: '100',
          entries: [validEntry],
        }),
      },
      {
        name: 'missing archivedBestScore',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          bestScore: validTotal,
          entries: [validEntry],
        }),
      },
      {
        name: 'inconsistent bestScore lower than entry totalScore',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          bestScore: validTotal - 1,
          archivedBestScore: null,
          entries: [validEntry],
        }),
      },
      {
        name: 'duplicate gameId in entries',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          bestScore: validTotal,
          archivedBestScore: null,
          entries: [validEntry, validEntry],
        }),
      },
      {
        name: 'entry totalScore mismatch with scorecard sum',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          bestScore: validTotal + 10,
          archivedBestScore: null,
          entries: [{ ...validEntry, totalScore: validTotal + 10 }],
        }),
      },
      {
        name: 'entry with incomplete scorecard (null category)',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          bestScore: validTotal - 3,
          archivedBestScore: null,
          entries: [
            {
              ...validEntry,
              totalScore: validTotal - 3,
              scorecard: { ...validScorecard, aces: null },
            },
          ],
        }),
      },
      {
        name: 'entry with invalid completedAt date',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          bestScore: validTotal,
          archivedBestScore: null,
          entries: [{ ...validEntry, completedAt: 'not-a-date' }],
        }),
      },
      {
        name: 'more than MAX_HISTORY_ENTRIES entries',
        raw: JSON.stringify({
          version: STORAGE_SCHEMA_VERSION,
          bestScore: validTotal,
          archivedBestScore: null,
          entries: Array.from({ length: MAX_HISTORY_ENTRIES + 1 }, (_, i) => ({
            ...validEntry,
            gameId: `overflow-${i}`,
          })),
        }),
      },
    ];

    it.each(invalidHistoryPayloads)(
      'discards corrupted history key and returns empty history for $name',
      ({ raw }) => {
        const storage = createMemoryStorage({
          [HISTORY_STORAGE_KEY]: raw,
        });

        expect(() => loadHistory(storage)).not.toThrow();
        expect(loadHistory(storage)).toEqual(createEmptyHistory());
        expect(storage.data.has(HISTORY_STORAGE_KEY)).toBe(false);
      },
    );
  });

  describe('storage exception resilience', () => {
    it('fails gracefully when getItem, setItem, and removeItem throw', () => {
      const throwingStorage: StorageLike = {
        getItem: vi.fn(() => {
          throw new Error('SecurityError');
        }),
        setItem: vi.fn(() => {
          throw new Error('QuotaExceededError');
        }),
        removeItem: vi.fn(() => {
          throw new Error('SecurityError');
        }),
      };

      const initial = createInitialGameState('game-err');
      const completed = createCompletedGame('game-err-done');

      expect(loadCurrentGame(throwingStorage)).toBeNull();
      expect(saveCurrentGame(initial, throwingStorage)).toBe(false);
      expect(clearCurrentGame(throwingStorage)).toBe(false);

      expect(loadHistory(throwingStorage)).toEqual(createEmptyHistory());
      expect(clearHistory(throwingStorage)).toBe(false);

      const recorded = recordCompletedGame(completed, {
        completedAt: '2026-01-01T00:00:00.000Z',
        storage: throwingStorage,
      });
      expect(recorded.entries).toHaveLength(1);
      expect(recorded.bestScore).toBe(getTotalScore(completed.scores));

      expect(
        removeCompletedGame('game-err-done', throwingStorage),
      ).toEqual(createEmptyHistory());
    });

    it('fails gracefully when storage is null', () => {
      const initial = createInitialGameState('game-null');
      const completed = createCompletedGame('game-null-done');

      expect(loadCurrentGame(null)).toBeNull();
      expect(saveCurrentGame(initial, null)).toBe(false);
      expect(clearCurrentGame(null)).toBe(false);
      expect(loadHistory(null)).toEqual(createEmptyHistory());
      expect(clearHistory(null)).toBe(false);

      const recorded = recordCompletedGame(completed, {
        completedAt: '2026-01-01T00:00:00.000Z',
        storage: null,
      });
      expect(recorded.entries).toHaveLength(1);
      expect(recorded.bestScore).toBe(getTotalScore(completed.scores));
      expect(removeCompletedGame('game-null-done', null)).toEqual(
        createEmptyHistory(),
      );
    });
  });
});
