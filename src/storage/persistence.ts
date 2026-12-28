import { getTotalScore } from '../engine/scoring';
import {
  CATEGORY_ORDER,
  type CategoryId,
  type Dice,
  type DiceLocks,
  type DieValue,
  type GameOverState,
  type GameState,
  type Scorecard,
  type TurnNumber,
  type UndoSnapshot,
} from '../engine/types';

export const CURRENT_GAME_STORAGE_KEY = 'chaser:v1:currentGame';
export const HISTORY_STORAGE_KEY = 'chaser:v1:history';
export const STORAGE_SCHEMA_VERSION = 1;
export const MAX_HISTORY_ENTRIES = 10;

const MAX_TOTAL_SCORE = 315;

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface CompletedGameRecord {
  readonly gameId: string;
  readonly totalScore: number;
  readonly completedAt: string;
  readonly scorecard: Scorecard;
}

export interface GameHistory {
  readonly bestScore: number | null;
  readonly entries: readonly CompletedGameRecord[];
}

export interface RecordCompletedGameOptions {
  readonly completedAt?: string;
  readonly storage?: StorageLike | null;
}

interface StoredCurrentGame {
  readonly version: typeof STORAGE_SCHEMA_VERSION;
  readonly state: GameState;
}

interface StoredHistory {
  readonly version: typeof STORAGE_SCHEMA_VERSION;
  readonly bestScore: number | null;
  readonly archivedBestScore: number | null;
  readonly entries: readonly CompletedGameRecord[];
}

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) {
    return storage;
  }
  try {
    return typeof globalThis.localStorage === 'undefined'
      ? null
      : globalThis.localStorage;
  } catch {
    return null;
  }
}

function safeGetItem(storage: StorageLike | null, key: string): string | null {
  if (storage === null) {
    return null;
  }
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(
  storage: StorageLike | null,
  key: string,
  value: string,
): boolean {
  if (storage === null) {
    return false;
  }
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(storage: StorageLike | null, key: string): boolean {
  if (storage === null) {
    return false;
  }
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isIntInRange(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}

function isValidTotalScore(value: unknown): value is number {
  return isIntInRange(value, 0, MAX_TOTAL_SCORE);
}

function isValidNullableTotalScore(value: unknown): value is number | null {
  return value === null || isValidTotalScore(value);
}

function isDieValue(value: unknown): value is DieValue {
  return isIntInRange(value, 1, 6);
}

function isTurnNumber(value: unknown): value is TurnNumber {
  return isIntInRange(value, 1, 12);
}

function isRollsInTurn(value: unknown): value is 1 | 2 | 3 {
  return value === 1 || value === 2 || value === 3;
}

function isValidDateString(value: unknown): value is string {
  return isNonEmptyString(value) && !Number.isNaN(Date.parse(value));
}

function parseDice(value: unknown): Dice | null {
  if (!Array.isArray(value) || value.length !== 5) {
    return null;
  }
  const d0: unknown = value[0];
  const d1: unknown = value[1];
  const d2: unknown = value[2];
  const d3: unknown = value[3];
  const d4: unknown = value[4];
  if (
    !isDieValue(d0) ||
    !isDieValue(d1) ||
    !isDieValue(d2) ||
    !isDieValue(d3) ||
    !isDieValue(d4)
  ) {
    return null;
  }
  return [d0, d1, d2, d3, d4];
}

function parseDiceLocks(value: unknown): DiceLocks | null {
  if (!Array.isArray(value) || value.length !== 5) {
    return null;
  }
  const l0: unknown = value[0];
  const l1: unknown = value[1];
  const l2: unknown = value[2];
  const l3: unknown = value[3];
  const l4: unknown = value[4];
  if (
    typeof l0 !== 'boolean' ||
    typeof l1 !== 'boolean' ||
    typeof l2 !== 'boolean' ||
    typeof l3 !== 'boolean' ||
    typeof l4 !== 'boolean'
  ) {
    return null;
  }
  return [l0, l1, l2, l3, l4];
}

function isValidCategoryScore(
  category: CategoryId,
  value: unknown,
): value is number {
  switch (category) {
    case 'chase_off':
      return value === 0 || value === 50;
    case 'straight':
      return value === 0 || value === 40;
    case 'even_straight':
      return value === 0 || value === 30;
    case 'four_dice':
    case 'full_house':
    case 'choice':
      return value === 0 || isIntInRange(value, 5, 30);
    case 'six_beans':
      return isIntInRange(value, 0, 30) && value % 6 === 0;
    case 'five_beans':
      return isIntInRange(value, 0, 25) && value % 5 === 0;
    case 'four_beans':
      return isIntInRange(value, 0, 20) && value % 4 === 0;
    case 'three_beans':
      return isIntInRange(value, 0, 15) && value % 3 === 0;
    case 'two_beans':
      return isIntInRange(value, 0, 10) && value % 2 === 0;
    case 'aces':
      return isIntInRange(value, 0, 5);
  }
}

function parseScorecardEntry(
  raw: Record<string, unknown>,
  category: CategoryId,
  requireComplete: boolean,
): { valid: true; value: number | null } | { valid: false } {
  if (!Object.prototype.hasOwnProperty.call(raw, category)) {
    return { valid: false };
  }
  const value = raw[category];
  if (value === null) {
    return requireComplete ? { valid: false } : { valid: true, value: null };
  }
  if (!isValidCategoryScore(category, value)) {
    return { valid: false };
  }
  return { valid: true, value };
}

function parseScorecard(
  value: unknown,
  requireComplete: boolean,
): Scorecard | null {
  if (!isPlainObject(value)) {
    return null;
  }
  if (Object.keys(value).length !== CATEGORY_ORDER.length) {
    return null;
  }

  const chaseOff = parseScorecardEntry(value, 'chase_off', requireComplete);
  const straight = parseScorecardEntry(value, 'straight', requireComplete);
  const evenStraight = parseScorecardEntry(
    value,
    'even_straight',
    requireComplete,
  );
  const fourDice = parseScorecardEntry(value, 'four_dice', requireComplete);
  const fullHouse = parseScorecardEntry(value, 'full_house', requireComplete);
  const choice = parseScorecardEntry(value, 'choice', requireComplete);
  const sixBeans = parseScorecardEntry(value, 'six_beans', requireComplete);
  const fiveBeans = parseScorecardEntry(value, 'five_beans', requireComplete);
  const fourBeans = parseScorecardEntry(value, 'four_beans', requireComplete);
  const threeBeans = parseScorecardEntry(
    value,
    'three_beans',
    requireComplete,
  );
  const twoBeans = parseScorecardEntry(value, 'two_beans', requireComplete);
  const aces = parseScorecardEntry(value, 'aces', requireComplete);

  if (
    !chaseOff.valid ||
    !straight.valid ||
    !evenStraight.valid ||
    !fourDice.valid ||
    !fullHouse.valid ||
    !choice.valid ||
    !sixBeans.valid ||
    !fiveBeans.valid ||
    !fourBeans.valid ||
    !threeBeans.valid ||
    !twoBeans.valid ||
    !aces.valid
  ) {
    return null;
  }

  return {
    chase_off: chaseOff.value,
    straight: straight.value,
    even_straight: evenStraight.value,
    four_dice: fourDice.value,
    full_house: fullHouse.value,
    choice: choice.value,
    six_beans: sixBeans.value,
    five_beans: fiveBeans.value,
    four_beans: fourBeans.value,
    three_beans: threeBeans.value,
    two_beans: twoBeans.value,
    aces: aces.value,
  };
}

function countFilledCategories(scores: Scorecard): number {
  let count = 0;
  for (const category of CATEGORY_ORDER) {
    if (scores[category] !== null) {
      count += 1;
    }
  }
  return count;
}

function cloneScorecard(scores: Scorecard): Scorecard {
  return {
    chase_off: scores.chase_off,
    straight: scores.straight,
    even_straight: scores.even_straight,
    four_dice: scores.four_dice,
    full_house: scores.full_house,
    choice: scores.choice,
    six_beans: scores.six_beans,
    five_beans: scores.five_beans,
    four_beans: scores.four_beans,
    three_beans: scores.three_beans,
    two_beans: scores.two_beans,
    aces: scores.aces,
  };
}

function parseUndoSnapshot(value: unknown): UndoSnapshot | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const { turn, rollsUsed, dice, locked, scores } = value;
  if (!isTurnNumber(turn) || !isRollsInTurn(rollsUsed)) {
    return null;
  }
  const parsedDice = parseDice(dice);
  const parsedLocks = parseDiceLocks(locked);
  const parsedScores = parseScorecard(scores, false);
  if (parsedDice === null || parsedLocks === null || parsedScores === null) {
    return null;
  }
  if (countFilledCategories(parsedScores) !== turn - 1) {
    return null;
  }
  return {
    turn,
    rollsUsed,
    dice: parsedDice,
    locked: parsedLocks,
    scores: parsedScores,
  };
}

function parseGameState(value: unknown): GameState | null {
  if (!isPlainObject(value)) {
    return null;
  }

  const { gameId, phase, turn, rollsUsed, dice, locked, scores, undoSnapshot } =
    value;

  if (!isNonEmptyString(gameId)) {
    return null;
  }
  const parsedDice = parseDice(dice);
  const parsedLocks = parseDiceLocks(locked);
  const parsedScores = parseScorecard(scores, phase === 'GAME_OVER');
  if (parsedDice === null || parsedLocks === null || parsedScores === null) {
    return null;
  }

  let parsedUndo: UndoSnapshot | null = null;
  if (undoSnapshot !== null) {
    parsedUndo = parseUndoSnapshot(undoSnapshot);
    if (parsedUndo === null) {
      return null;
    }
  }

  const filledCount = countFilledCategories(parsedScores);

  switch (phase) {
    case 'AWAITING_FIRST_ROLL': {
      if (!isTurnNumber(turn) || rollsUsed !== 0) {
        return null;
      }
      if (filledCount !== turn - 1) {
        return null;
      }
      if (parsedUndo !== null && parsedUndo.turn !== turn - 1) {
        return null;
      }
      return {
        gameId,
        phase,
        turn,
        rollsUsed: 0,
        dice: parsedDice,
        locked: parsedLocks,
        scores: parsedScores,
        undoSnapshot: parsedUndo,
      };
    }

    case 'IN_TURN': {
      if (!isTurnNumber(turn) || !isRollsInTurn(rollsUsed)) {
        return null;
      }
      if (filledCount !== turn - 1 || parsedUndo !== null) {
        return null;
      }
      return {
        gameId,
        phase,
        turn,
        rollsUsed,
        dice: parsedDice,
        locked: parsedLocks,
        scores: parsedScores,
        undoSnapshot: null,
      };
    }

    case 'GAME_OVER': {
      if (turn !== 12 || rollsUsed !== 0 || filledCount !== 12) {
        return null;
      }
      if (parsedUndo !== null && parsedUndo.turn !== 12) {
        return null;
      }
      return {
        gameId,
        phase,
        turn: 12,
        rollsUsed: 0,
        dice: parsedDice,
        locked: parsedLocks,
        scores: parsedScores,
        undoSnapshot: parsedUndo,
      };
    }

    default:
      return null;
  }
}

function parseCompletedGameRecord(value: unknown): CompletedGameRecord | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const { gameId, totalScore, completedAt, scorecard } = value;
  if (
    !isNonEmptyString(gameId) ||
    !isValidTotalScore(totalScore) ||
    !isValidDateString(completedAt)
  ) {
    return null;
  }
  const parsedScorecard = parseScorecard(scorecard, true);
  if (parsedScorecard === null) {
    return null;
  }
  if (getTotalScore(parsedScorecard) !== totalScore) {
    return null;
  }
  return {
    gameId,
    totalScore,
    completedAt,
    scorecard: parsedScorecard,
  };
}

function computeBestScore(
  archivedBestScore: number | null,
  entries: readonly CompletedGameRecord[],
): number | null {
  let best = archivedBestScore;
  for (const entry of entries) {
    if (best === null || entry.totalScore > best) {
      best = entry.totalScore;
    }
  }
  return best;
}

function createEmptyStoredHistory(): StoredHistory {
  return {
    version: STORAGE_SCHEMA_VERSION,
    bestScore: null,
    archivedBestScore: null,
    entries: [],
  };
}

function toPublicHistory(stored: StoredHistory): GameHistory {
  return {
    bestScore: stored.bestScore,
    entries: stored.entries,
  };
}

function parseStoredHistory(value: unknown): StoredHistory | null {
  if (!isPlainObject(value)) {
    return null;
  }
  if (value.version !== STORAGE_SCHEMA_VERSION) {
    return null;
  }
  if (
    !isValidNullableTotalScore(value.bestScore) ||
    !isValidNullableTotalScore(value.archivedBestScore)
  ) {
    return null;
  }
  if (
    !Array.isArray(value.entries) ||
    value.entries.length > MAX_HISTORY_ENTRIES
  ) {
    return null;
  }

  const seenIds = new Set<string>();
  const entries: CompletedGameRecord[] = [];
  for (const rawEntry of value.entries) {
    const parsedEntry = parseCompletedGameRecord(rawEntry);
    if (parsedEntry === null || seenIds.has(parsedEntry.gameId)) {
      return null;
    }
    seenIds.add(parsedEntry.gameId);
    entries.push(parsedEntry);
  }

  const expectedBest = computeBestScore(value.archivedBestScore, entries);
  if (value.bestScore !== expectedBest) {
    return null;
  }

  return {
    version: STORAGE_SCHEMA_VERSION,
    bestScore: value.bestScore,
    archivedBestScore: value.archivedBestScore,
    entries,
  };
}

function loadStoredHistory(target: StorageLike | null): StoredHistory {
  const raw = safeGetItem(target, HISTORY_STORAGE_KEY);
  if (raw === null) {
    return createEmptyStoredHistory();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    safeRemoveItem(target, HISTORY_STORAGE_KEY);
    return createEmptyStoredHistory();
  }

  const stored = parseStoredHistory(parsed);
  if (stored === null) {
    safeRemoveItem(target, HISTORY_STORAGE_KEY);
    return createEmptyStoredHistory();
  }
  return stored;
}

export function createEmptyHistory(): GameHistory {
  return {
    bestScore: null,
    entries: [],
  };
}

export function loadCurrentGame(storage?: StorageLike | null): GameState | null {
  const target = resolveStorage(storage);
  const raw = safeGetItem(target, CURRENT_GAME_STORAGE_KEY);
  if (raw === null) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    safeRemoveItem(target, CURRENT_GAME_STORAGE_KEY);
    return null;
  }

  if (!isPlainObject(parsed) || parsed.version !== STORAGE_SCHEMA_VERSION) {
    safeRemoveItem(target, CURRENT_GAME_STORAGE_KEY);
    return null;
  }

  const state = parseGameState(parsed.state);
  if (state === null) {
    safeRemoveItem(target, CURRENT_GAME_STORAGE_KEY);
    return null;
  }
  return state;
}

export function saveCurrentGame(
  state: GameState,
  storage?: StorageLike | null,
): boolean {
  const target = resolveStorage(storage);
  const payload: StoredCurrentGame = {
    version: STORAGE_SCHEMA_VERSION,
    state,
  };
  let serialized: string;
  try {
    serialized = JSON.stringify(payload);
  } catch {
    return false;
  }
  return safeSetItem(target, CURRENT_GAME_STORAGE_KEY, serialized);
}

export function clearCurrentGame(storage?: StorageLike | null): boolean {
  return safeRemoveItem(resolveStorage(storage), CURRENT_GAME_STORAGE_KEY);
}

export function loadHistory(storage?: StorageLike | null): GameHistory {
  return toPublicHistory(loadStoredHistory(resolveStorage(storage)));
}

export function recordCompletedGame(
  state: GameOverState,
  options?: RecordCompletedGameOptions,
): GameHistory {
  const target = resolveStorage(options?.storage);
  const stored = loadStoredHistory(target);

  const nextRecord: CompletedGameRecord = {
    gameId: state.gameId,
    totalScore: getTotalScore(state.scores),
    completedAt: options?.completedAt ?? new Date().toISOString(),
    scorecard: cloneScorecard(state.scores),
  };

  // Remove any prior record with the same gameId BEFORE prepending and trimming
  // so re-recording when history is full never evicts the 10th entry.
  const withoutDuplicate = stored.entries.filter(
    (entry) => entry.gameId !== state.gameId,
  );
  const nextEntries: CompletedGameRecord[] = [nextRecord, ...withoutDuplicate];

  let nextArchivedBest = stored.archivedBestScore;
  while (nextEntries.length > MAX_HISTORY_ENTRIES) {
    const evicted = nextEntries.pop();
    if (evicted !== undefined) {
      if (nextArchivedBest === null || evicted.totalScore > nextArchivedBest) {
        nextArchivedBest = evicted.totalScore;
      }
    }
  }

  const nextStored: StoredHistory = {
    version: STORAGE_SCHEMA_VERSION,
    bestScore: computeBestScore(nextArchivedBest, nextEntries),
    archivedBestScore: nextArchivedBest,
    entries: nextEntries,
  };

  try {
    safeSetItem(target, HISTORY_STORAGE_KEY, JSON.stringify(nextStored));
  } catch {
    // Graceful degradation on serialization failure
  }

  return toPublicHistory(nextStored);
}

export function removeCompletedGame(
  gameId: string,
  storage?: StorageLike | null,
): GameHistory {
  const target = resolveStorage(storage);
  const stored = loadStoredHistory(target);
  const filtered = stored.entries.filter((entry) => entry.gameId !== gameId);

  if (filtered.length === stored.entries.length) {
    return toPublicHistory(stored);
  }

  const nextStored: StoredHistory = {
    version: STORAGE_SCHEMA_VERSION,
    bestScore: computeBestScore(stored.archivedBestScore, filtered),
    archivedBestScore: stored.archivedBestScore,
    entries: filtered,
  };

  try {
    safeSetItem(target, HISTORY_STORAGE_KEY, JSON.stringify(nextStored));
  } catch {
    // Graceful degradation on serialization failure
  }

  return toPublicHistory(nextStored);
}

export function clearHistory(storage?: StorageLike | null): boolean {
  return safeRemoveItem(resolveStorage(storage), HISTORY_STORAGE_KEY);
}
