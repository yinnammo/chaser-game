import { describe, expect, it } from 'vitest';
import { createEmptyScorecard } from '../engine/gameReducer';
import type { MatchState } from '../engine/matchReducer';
import { CATEGORY_ORDER, type Scorecard } from '../engine/types';
import {
  AI_HISTORY_STORAGE_KEY,
  AI_MATCH_STORAGE_KEY,
  AI_PREFS_STORAGE_KEY,
  clearAiHistory,
  clearAiMatch,
  createDefaultAiPrefs,
  createEmptyAiHistory,
  loadAiHistory,
  loadAiMatch,
  loadAiPrefs,
  MAX_AI_HISTORY_ENTRIES,
  recordCompletedMatch,
  saveAiMatch,
  saveAiPrefs,
  type AiPrefs,
} from './aiMatchStorage';
import {
  COACH_PREFS_STORAGE_KEY,
  loadCoachPrefs,
  saveCoachPrefs,
} from './coachPrefs';
import {
  CURRENT_GAME_STORAGE_KEY,
  HISTORY_STORAGE_KEY,
  type StorageLike,
} from './persistence';

function createMemoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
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

function createThrowingStorage(): StorageLike {
  return {
    getItem: () => {
      throw new Error('storage read failed');
    },
    setItem: () => {
      throw new Error('storage write failed');
    },
    removeItem: () => {
      throw new Error('storage remove failed');
    },
  };
}

function makeFullScorecard(baseAces: number, fourDice = 20): Scorecard {
  return {
    chase_off: 0,
    straight: 40,
    even_straight: 30,
    four_dice: fourDice,
    full_house: 25,
    choice: 20,
    six_beans: 18,
    five_beans: 15,
    four_beans: 12,
    three_beans: 9,
    two_beans: 6,
    aces: baseAces,
  };
}

function sumScorecard(scores: Scorecard): number {
  let sum = 0;
  for (const cat of CATEGORY_ORDER) {
    sum += scores[cat] ?? 0;
  }
  return sum;
}

function makeMatchOverState(
  matchId: string,
  playerScores: Scorecard,
  aiScores: Scorecard,
  difficulty: 'standard' | 'master' = 'standard',
  firstActor: 'PLAYER' | 'AI' = 'PLAYER',
): MatchState {
  const pTotal = sumScorecard(playerScores);
  const aTotal = sumScorecard(aiScores);
  const winner =
    pTotal > aTotal ? 'PLAYER_WIN' : aTotal > pTotal ? 'AI_WIN' : 'DRAW';
  return {
    matchId,
    difficulty,
    firstActor,
    activeActor: firstActor === 'PLAYER' ? 'AI' : 'PLAYER',
    round: 12,
    phase: 'MATCH_OVER',
    dice: [1, 2, 3, 4, 5],
    locked: [false, false, false, false, false],
    rollsUsed: 0,
    playerScores,
    aiScores,
    pendingAiReroll: null,
    lastAiStep: {
      type: 'SCORE',
      round: 12,
      category: 'aces',
      score: aiScores.aces ?? 0,
    },
    winner,
  };
}

function makeInProgressMatchState(matchId = 'match-in-progress'): MatchState {
  const playerScores = createEmptyScorecard();
  const aiScores = createEmptyScorecard();
  playerScores.straight = 40;
  playerScores.six_beans = 18;
  aiScores.even_straight = 30;
  return {
    matchId,
    difficulty: 'master',
    firstActor: 'PLAYER',
    activeActor: 'AI',
    round: 2,
    phase: 'IN_TURN',
    dice: [6, 6, 3, 2, 1],
    locked: [true, true, false, false, false],
    rollsUsed: 1,
    playerScores,
    aiScores,
    pendingAiReroll: {
      keepValues: [6, 6],
      locks: [true, true, false, false, false],
    },
    lastAiStep: {
      type: 'LOCK',
      round: 2,
      rollNumber: 1,
      keepValues: [6, 6],
      locks: [true, true, false, false, false],
    },
    winner: null,
  };
}

describe('aiMatchStorage', () => {
  describe('chaser:v1:aiMatch', () => {
    it('saves, loads, and clears a valid in-progress MatchState', () => {
      const storage = createMemoryStorage();
      const state = makeInProgressMatchState();

      expect(loadAiMatch(storage)).toBeNull();
      expect(saveAiMatch(state, storage)).toBe(true);
      expect(storage.data.has(AI_MATCH_STORAGE_KEY)).toBe(true);
      expect(loadAiMatch(storage)).toEqual(state);

      expect(clearAiMatch(storage)).toBe(true);
      expect(loadAiMatch(storage)).toBeNull();
    });

    it('cleans up corrupted JSON, wrong version, or invalid schema safely', () => {
      const storage = createMemoryStorage();

      storage.setItem(AI_MATCH_STORAGE_KEY, '{not-json');
      expect(loadAiMatch(storage)).toBeNull();
      expect(storage.data.has(AI_MATCH_STORAGE_KEY)).toBe(false);

      storage.setItem(
        AI_MATCH_STORAGE_KEY,
        JSON.stringify({ version: 2, state: makeInProgressMatchState() }),
      );
      expect(loadAiMatch(storage)).toBeNull();
      expect(storage.data.has(AI_MATCH_STORAGE_KEY)).toBe(false);

      // Invalid winner vs scores mismatch
      const badWinner = {
        ...makeMatchOverState(
          'm-bad',
          makeFullScorecard(5),
          makeFullScorecard(1),
        ),
        winner: 'AI_WIN',
      };
      storage.setItem(
        AI_MATCH_STORAGE_KEY,
        JSON.stringify({ version: 1, state: badWinner }),
      );
      expect(loadAiMatch(storage)).toBeNull();
      expect(storage.data.has(AI_MATCH_STORAGE_KEY)).toBe(false);

      // Invalid pendingAiReroll when activeActor is PLAYER
      const badPending = {
        ...makeInProgressMatchState(),
        activeActor: 'PLAYER',
      };
      storage.setItem(
        AI_MATCH_STORAGE_KEY,
        JSON.stringify({ version: 1, state: badPending }),
      );
      expect(loadAiMatch(storage)).toBeNull();
      expect(storage.data.has(AI_MATCH_STORAGE_KEY)).toBe(false);
    });
  });

  describe('chaser:v1:aiHistory', () => {
    it('records completed matches newest-first and deduplicates by matchId without double-counting stats', () => {
      const storage = createMemoryStorage();
      expect(loadAiHistory(storage)).toEqual(createEmptyAiHistory());

      const winState = makeMatchOverState(
        'match-1',
        makeFullScorecard(5),
        makeFullScorecard(1),
      );
      const lossState = makeMatchOverState(
        'match-2',
        makeFullScorecard(1),
        makeFullScorecard(5),
        'master',
        'AI',
      );
      const drawState = makeMatchOverState(
        'match-3',
        makeFullScorecard(3),
        makeFullScorecard(3),
      );

      recordCompletedMatch(winState, {
        storage,
        completedAt: '2026-12-30T01:00:00.000Z',
      });
      // Re-record match-1 -> must deduplicate and NOT increment wins
      const afterDup = recordCompletedMatch(winState, {
        storage,
        completedAt: '2026-12-30T01:05:00.000Z',
      });
      expect(afterDup.stats).toEqual({ wins: 1, losses: 0, draws: 0 });
      expect(afterDup.entries).toHaveLength(1);

      recordCompletedMatch(lossState, {
        storage,
        completedAt: '2026-12-30T02:00:00.000Z',
      });
      const finalHistory = recordCompletedMatch(drawState, {
        storage,
        completedAt: '2026-12-30T03:00:00.000Z',
      });

      expect(finalHistory.stats).toEqual({ wins: 1, losses: 1, draws: 1 });
      expect(finalHistory.entries.map((e) => e.matchId)).toEqual([
        'match-3',
        'match-2',
        'match-1',
      ]);
      expect(loadAiHistory(storage)).toEqual(finalHistory);

      expect(clearAiHistory(storage)).toBe(true);
      expect(loadAiHistory(storage)).toEqual(createEmptyAiHistory());
    });

    it('caps entries at 10 newest-first while preserving cumulative stats across 12 distinct matches on reload', () => {
      const storage = createMemoryStorage();

      // 5 wins, 4 losses, 3 draws = 12 matches
      for (let i = 1; i <= 12; i += 1) {
        let pScores: Scorecard;
        let aScores: Scorecard;
        if (i <= 5) {
          pScores = makeFullScorecard(5);
          aScores = makeFullScorecard(1);
        } else if (i <= 9) {
          pScores = makeFullScorecard(1);
          aScores = makeFullScorecard(5);
        } else {
          pScores = makeFullScorecard(3);
          aScores = makeFullScorecard(3);
        }

        const state = makeMatchOverState(
          `match-${i}`,
          pScores,
          aScores,
          i % 2 === 0 ? 'master' : 'standard',
        );
        recordCompletedMatch(state, {
          storage,
          completedAt: `2026-12-30T${String(i).padStart(2, '0')}:00:00.000Z`,
        });
      }

      const reloaded = loadAiHistory(storage);
      expect(reloaded.entries).toHaveLength(MAX_AI_HISTORY_ENTRIES);
      expect(reloaded.entries[0]?.matchId).toBe('match-12');
      expect(reloaded.entries[9]?.matchId).toBe('match-3');
      expect(reloaded.stats).toEqual({ wins: 5, losses: 4, draws: 3 });
      expect(reloaded.stats.wins + reloaded.stats.losses + reloaded.stats.draws).toBe(12);
    });

    it('rejects history when cumulative stats are less than visible entry counts or corrupted', () => {
      const storage = createMemoryStorage();
      const winState = makeMatchOverState(
        'm-win',
        makeFullScorecard(5),
        makeFullScorecard(1),
      );
      const saved = recordCompletedMatch(winState, {
        storage,
        completedAt: '2026-12-30T01:00:00.000Z',
      });

      // Tamper stats.wins to be less than visible wins (0 < 1)
      storage.setItem(
        AI_HISTORY_STORAGE_KEY,
        JSON.stringify({
          ...saved,
          stats: { wins: 0, losses: 0, draws: 0 },
        }),
      );
      expect(loadAiHistory(storage)).toEqual(createEmptyAiHistory());
      expect(storage.data.has(AI_HISTORY_STORAGE_KEY)).toBe(false);

      // Corrupted JSON
      storage.setItem(AI_HISTORY_STORAGE_KEY, '<<<invalid>>>');
      expect(loadAiHistory(storage)).toEqual(createEmptyAiHistory());
      expect(storage.data.has(AI_HISTORY_STORAGE_KEY)).toBe(false);
    });
  });

  describe('chaser:v1:aiPrefs', () => {
    it('returns default prefs and persists valid updates', () => {
      const storage = createMemoryStorage();
      expect(loadAiPrefs(storage)).toEqual(createDefaultAiPrefs());
      expect(loadAiPrefs(storage)).toEqual({
        version: 1,
        aiSpeed: 'normal',
        preferredDifficulty: 'standard',
      });

      const next: AiPrefs = {
        version: 1,
        aiSpeed: 'fast',
        preferredDifficulty: 'master',
      };
      expect(saveAiPrefs(next, storage)).toBe(true);
      expect(loadAiPrefs(storage)).toEqual(next);
    });

    it('cleans up invalid aiPrefs and falls back to defaults', () => {
      const storage = createMemoryStorage();
      storage.setItem(
        AI_PREFS_STORAGE_KEY,
        JSON.stringify({
          version: 1,
          aiSpeed: 'turbo',
          preferredDifficulty: 'standard',
        }),
      );
      expect(loadAiPrefs(storage)).toEqual(createDefaultAiPrefs());
      expect(storage.data.has(AI_PREFS_STORAGE_KEY)).toBe(false);
    });
  });

  describe('resilience & solo isolation', () => {
    it('handles throwing StorageLike without crashing', () => {
      const throwing = createThrowingStorage();
      const state = makeInProgressMatchState();
      const done = makeMatchOverState(
        'm-throw',
        makeFullScorecard(5),
        makeFullScorecard(1),
      );

      expect(loadAiMatch(throwing)).toBeNull();
      expect(saveAiMatch(state, throwing)).toBe(false);
      expect(clearAiMatch(throwing)).toBe(false);

      expect(loadAiHistory(throwing)).toEqual(createEmptyAiHistory());
      expect(recordCompletedMatch(done, { storage: throwing }).stats).toEqual({
        wins: 1,
        losses: 0,
        draws: 0,
      });
      expect(clearAiHistory(throwing)).toBe(false);

      expect(loadAiPrefs(throwing)).toEqual(createDefaultAiPrefs());
      expect(saveAiPrefs(createDefaultAiPrefs(), throwing)).toBe(false);
    });

    it('never mutates solo storage keys', () => {
      const storage = createMemoryStorage();
      storage.setItem(CURRENT_GAME_STORAGE_KEY, '{"solo":"game"}');
      storage.setItem(HISTORY_STORAGE_KEY, '{"solo":"history"}');
      saveCoachPrefs({ version: 1, reviewEnabled: false }, storage);

      saveAiMatch(makeInProgressMatchState(), storage);
      recordCompletedMatch(
        makeMatchOverState('m-iso', makeFullScorecard(5), makeFullScorecard(1)),
        { storage, completedAt: '2026-12-30T01:00:00.000Z' },
      );
      saveAiPrefs(
        { version: 1, aiSpeed: 'fast', preferredDifficulty: 'master' },
        storage,
      );
      clearAiMatch(storage);
      clearAiHistory(storage);

      expect(storage.getItem(CURRENT_GAME_STORAGE_KEY)).toBe('{"solo":"game"}');
      expect(storage.getItem(HISTORY_STORAGE_KEY)).toBe('{"solo":"history"}');
      expect(storage.getItem(COACH_PREFS_STORAGE_KEY)).toBeTruthy();
      expect(loadCoachPrefs(storage)).toEqual({
        version: 1,
        reviewEnabled: false,
      });
    });
  });
});
