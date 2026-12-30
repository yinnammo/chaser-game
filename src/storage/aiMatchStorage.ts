import type {
  AiDifficulty,
  AiStepRecord,
  MatchActor,
  MatchPhase,
  MatchState,
  MatchWinner,
  PendingAiReroll,
} from '../engine/matchReducer';
import { getTotalScore } from '../engine/scoring';
import {
  CATEGORY_ORDER,
  type CategoryId,
  type Dice,
  type DiceLocks,
  type DieValue,
  type Scorecard,
} from '../engine/types';
import type { StorageLike } from './persistence';

export const AI_MATCH_STORAGE_KEY = 'chaser:v1:aiMatch';
export const AI_HISTORY_STORAGE_KEY = 'chaser:v1:aiHistory';
export const AI_PREFS_STORAGE_KEY = 'chaser:v1:aiPrefs';
export const AI_STORAGE_SCHEMA_VERSION = 1;
export const MAX_AI_HISTORY_ENTRIES = 10;

const MAX_TOTAL_SCORE = 315;
const CATEGORY_SET: ReadonlySet<string> = new Set(CATEGORY_ORDER);

export type AiSpeed = 'normal' | 'fast';

export interface MatchHistoryStats {
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
}

export interface MatchHistoryEntry {
  readonly matchId: string;
  readonly completedAt: string;
  readonly difficulty: AiDifficulty;
  readonly firstActor: MatchActor;
  readonly playerTotal: number;
  readonly aiTotal: number;
  readonly winner: MatchWinner;
  readonly playerScores: Scorecard;
  readonly aiScores: Scorecard;
}

export interface MatchHistory {
  readonly version: typeof AI_STORAGE_SCHEMA_VERSION;
  readonly stats: MatchHistoryStats;
  readonly entries: readonly MatchHistoryEntry[];
}

export interface AiPrefs {
  readonly version: typeof AI_STORAGE_SCHEMA_VERSION;
  readonly aiSpeed: AiSpeed;
  readonly preferredDifficulty: AiDifficulty;
}

export interface RecordCompletedMatchOptions {
  readonly completedAt?: string;
  readonly storage?: StorageLike | null;
}

interface StoredAiMatch {
  readonly version: typeof AI_STORAGE_SCHEMA_VERSION;
  readonly state: MatchState;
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

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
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

function isDieValue(value: unknown): value is DieValue {
  return isIntInRange(value, 1, 6);
}

function isMatchActor(value: unknown): value is MatchActor {
  return value === 'PLAYER' || value === 'AI';
}

function isAiDifficulty(value: unknown): value is AiDifficulty {
  return value === 'standard' || value === 'master';
}

function isMatchPhase(value: unknown): value is MatchPhase {
  return (
    value === 'AWAITING_FIRST_ROLL' ||
    value === 'IN_TURN' ||
    value === 'MATCH_OVER'
  );
}

function isMatchWinner(value: unknown): value is MatchWinner {
  return value === 'PLAYER_WIN' || value === 'AI_WIN' || value === 'DRAW';
}

function isAiSpeed(value: unknown): value is AiSpeed {
  return value === 'normal' || value === 'fast';
}

function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === 'string' && CATEGORY_SET.has(value);
}

function isValidDateString(value: unknown): value is string {
  return isNonEmptyString(value) && !Number.isNaN(Date.parse(value));
}

function computeWinnerFromTotals(
  playerTotal: number,
  aiTotal: number,
): MatchWinner {
  if (playerTotal > aiTotal) return 'PLAYER_WIN';
  if (aiTotal > playerTotal) return 'AI_WIN';
  return 'DRAW';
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

function countFilledCategories(scores: Scorecard): number {
  let count = 0;
  for (const category of CATEGORY_ORDER) {
    if (scores[category] !== null) {
      count += 1;
    }
  }
  return count;
}

function parseKeepValues(value: unknown): readonly DieValue[] | null {
  if (!Array.isArray(value) || value.length > 4) {
    return null;
  }
  const result: DieValue[] = [];
  for (const item of value) {
    if (!isDieValue(item)) {
      return null;
    }
    result.push(item);
  }
  return result;
}

function parsePendingAiReroll(value: unknown): PendingAiReroll | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const keepValues = parseKeepValues(value.keepValues);
  const locks = parseDiceLocks(value.locks);
  if (keepValues === null || locks === null || keepValues.length === 0) {
    return null;
  }
  return { keepValues, locks };
}

function parseAiStepRecord(value: unknown): AiStepRecord | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const { type, round } = value;
  if (!isIntInRange(round, 1, 12)) {
    return null;
  }

  switch (type) {
    case 'ROLL': {
      const dice = parseDice(value.dice);
      if (value.rollNumber !== 1 || dice === null) {
        return null;
      }
      return { type: 'ROLL', round, rollNumber: 1, dice };
    }
    case 'LOCK': {
      const keepValues = parseKeepValues(value.keepValues);
      const locks = parseDiceLocks(value.locks);
      if (
        (value.rollNumber !== 1 && value.rollNumber !== 2) ||
        keepValues === null ||
        locks === null
      ) {
        return null;
      }
      return {
        type: 'LOCK',
        round,
        rollNumber: value.rollNumber,
        keepValues,
        locks,
      };
    }
    case 'REROLL': {
      const keepValues = parseKeepValues(value.keepValues);
      const dice = parseDice(value.dice);
      if (
        (value.rollNumber !== 2 && value.rollNumber !== 3) ||
        keepValues === null ||
        dice === null
      ) {
        return null;
      }
      return {
        type: 'REROLL',
        round,
        rollNumber: value.rollNumber,
        keepValues,
        dice,
      };
    }
    case 'SCORE': {
      if (
        !isCategoryId(value.category) ||
        !isValidCategoryScore(value.category, value.score)
      ) {
        return null;
      }
      return {
        type: 'SCORE',
        round,
        category: value.category,
        score: value.score,
      };
    }
    default:
      return null;
  }
}

function parseMatchState(value: unknown): MatchState | null {
  if (!isPlainObject(value)) {
    return null;
  }

  const {
    matchId,
    difficulty,
    firstActor,
    activeActor,
    round,
    phase,
    dice,
    locked,
    rollsUsed,
    playerScores,
    aiScores,
    pendingAiReroll,
    lastAiStep,
    winner,
  } = value;

  if (
    !isNonEmptyString(matchId) ||
    !isAiDifficulty(difficulty) ||
    !isMatchActor(firstActor) ||
    !isMatchActor(activeActor) ||
    !isIntInRange(round, 1, 12) ||
    !isMatchPhase(phase) ||
    !isIntInRange(rollsUsed, 0, 3)
  ) {
    return null;
  }

  const parsedDice = parseDice(dice);
  const parsedLocks = parseDiceLocks(locked);
  const parsedPlayerScores = parseScorecard(
    playerScores,
    phase === 'MATCH_OVER',
  );
  const parsedAiScores = parseScorecard(aiScores, phase === 'MATCH_OVER');
  if (
    parsedDice === null ||
    parsedLocks === null ||
    parsedPlayerScores === null ||
    parsedAiScores === null
  ) {
    return null;
  }

  let parsedPending: PendingAiReroll | null = null;
  if (pendingAiReroll !== null) {
    parsedPending = parsePendingAiReroll(pendingAiReroll);
    if (parsedPending === null) {
      return null;
    }
  }

  let parsedLastAiStep: AiStepRecord | null = null;
  if (lastAiStep !== null) {
    parsedLastAiStep = parseAiStepRecord(lastAiStep);
    if (parsedLastAiStep === null) {
      return null;
    }
  }

  const playerFilled = countFilledCategories(parsedPlayerScores);
  const aiFilled = countFilledCategories(parsedAiScores);

  if (phase === 'MATCH_OVER') {
    if (
      round !== 12 ||
      rollsUsed !== 0 ||
      playerFilled !== 12 ||
      aiFilled !== 12 ||
      parsedPending !== null ||
      !isMatchWinner(winner)
    ) {
      return null;
    }
    const expectedWinner = computeWinnerFromTotals(
      getTotalScore(parsedPlayerScores),
      getTotalScore(parsedAiScores),
    );
    if (winner !== expectedWinner) {
      return null;
    }
  } else {
    if (winner !== null) {
      return null;
    }
    if (phase === 'AWAITING_FIRST_ROLL' && rollsUsed !== 0) {
      return null;
    }
    if (phase === 'IN_TURN' && rollsUsed === 0) {
      return null;
    }
    if (parsedPending !== null && (activeActor !== 'AI' || phase !== 'IN_TURN')) {
      return null;
    }
    const firstFilled = firstActor === 'PLAYER' ? playerFilled : aiFilled;
    const secondFilled = firstActor === 'PLAYER' ? aiFilled : playerFilled;
    const expectedFirstFilled = activeActor === firstActor ? round - 1 : round;
    const expectedSecondFilled = round - 1;
    if (
      firstFilled !== expectedFirstFilled ||
      secondFilled !== expectedSecondFilled
    ) {
      return null;
    }
  }

  return {
    matchId,
    difficulty,
    firstActor,
    activeActor,
    round,
    phase,
    dice: parsedDice,
    locked: parsedLocks,
    rollsUsed: rollsUsed as 0 | 1 | 2 | 3,
    playerScores: parsedPlayerScores,
    aiScores: parsedAiScores,
    pendingAiReroll: parsedPending,
    lastAiStep: parsedLastAiStep,
    winner: phase === 'MATCH_OVER' ? (winner as MatchWinner) : null,
  };
}

function parseMatchHistoryEntry(value: unknown): MatchHistoryEntry | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const {
    matchId,
    completedAt,
    difficulty,
    firstActor,
    playerTotal,
    aiTotal,
    winner,
    playerScores,
    aiScores,
  } = value;

  if (
    !isNonEmptyString(matchId) ||
    !isValidDateString(completedAt) ||
    !isAiDifficulty(difficulty) ||
    !isMatchActor(firstActor) ||
    !isIntInRange(playerTotal, 0, MAX_TOTAL_SCORE) ||
    !isIntInRange(aiTotal, 0, MAX_TOTAL_SCORE) ||
    !isMatchWinner(winner)
  ) {
    return null;
  }

  const parsedPlayerScores = parseScorecard(playerScores, true);
  const parsedAiScores = parseScorecard(aiScores, true);
  if (parsedPlayerScores === null || parsedAiScores === null) {
    return null;
  }

  if (
    getTotalScore(parsedPlayerScores) !== playerTotal ||
    getTotalScore(parsedAiScores) !== aiTotal
  ) {
    return null;
  }

  if (winner !== computeWinnerFromTotals(playerTotal, aiTotal)) {
    return null;
  }

  return {
    matchId,
    completedAt,
    difficulty,
    firstActor,
    playerTotal,
    aiTotal,
    winner,
    playerScores: parsedPlayerScores,
    aiScores: parsedAiScores,
  };
}

function parseMatchHistory(value: unknown): MatchHistory | null {
  if (!isPlainObject(value)) {
    return null;
  }
  if (value.version !== AI_STORAGE_SCHEMA_VERSION) {
    return null;
  }
  if (!isPlainObject(value.stats)) {
    return null;
  }
  const { wins, losses, draws } = value.stats;
  if (
    !isNonNegativeInt(wins) ||
    !isNonNegativeInt(losses) ||
    !isNonNegativeInt(draws)
  ) {
    return null;
  }
  if (
    !Array.isArray(value.entries) ||
    value.entries.length > MAX_AI_HISTORY_ENTRIES
  ) {
    return null;
  }

  const seenIds = new Set<string>();
  const entries: MatchHistoryEntry[] = [];
  let entriesWins = 0;
  let entriesLosses = 0;
  let entriesDraws = 0;

  for (const rawEntry of value.entries) {
    const parsedEntry = parseMatchHistoryEntry(rawEntry);
    if (parsedEntry === null || seenIds.has(parsedEntry.matchId)) {
      return null;
    }
    seenIds.add(parsedEntry.matchId);
    entries.push(parsedEntry);
    if (parsedEntry.winner === 'PLAYER_WIN') {
      entriesWins += 1;
    } else if (parsedEntry.winner === 'AI_WIN') {
      entriesLosses += 1;
    } else {
      entriesDraws += 1;
    }
  }

  // Cumulative stats must be >= visible entry counts because entries are capped at 10.
  if (wins < entriesWins || losses < entriesLosses || draws < entriesDraws) {
    return null;
  }

  return {
    version: AI_STORAGE_SCHEMA_VERSION,
    stats: { wins, losses, draws },
    entries,
  };
}

function parseAiPrefs(value: unknown): AiPrefs | null {
  if (!isPlainObject(value)) {
    return null;
  }
  if (value.version !== AI_STORAGE_SCHEMA_VERSION) {
    return null;
  }
  if (!isAiSpeed(value.aiSpeed) || !isAiDifficulty(value.preferredDifficulty)) {
    return null;
  }
  return {
    version: AI_STORAGE_SCHEMA_VERSION,
    aiSpeed: value.aiSpeed,
    preferredDifficulty: value.preferredDifficulty,
  };
}

export function createEmptyAiHistory(): MatchHistory {
  return {
    version: AI_STORAGE_SCHEMA_VERSION,
    stats: { wins: 0, losses: 0, draws: 0 },
    entries: [],
  };
}

export function createDefaultAiPrefs(): AiPrefs {
  return {
    version: AI_STORAGE_SCHEMA_VERSION,
    aiSpeed: 'normal',
    preferredDifficulty: 'standard',
  };
}

export function loadAiMatch(storage?: StorageLike | null): MatchState | null {
  const target = resolveStorage(storage);
  const raw = safeGetItem(target, AI_MATCH_STORAGE_KEY);
  if (raw === null) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    safeRemoveItem(target, AI_MATCH_STORAGE_KEY);
    return null;
  }

  if (!isPlainObject(parsed) || parsed.version !== AI_STORAGE_SCHEMA_VERSION) {
    safeRemoveItem(target, AI_MATCH_STORAGE_KEY);
    return null;
  }

  const state = parseMatchState(parsed.state);
  if (state === null) {
    safeRemoveItem(target, AI_MATCH_STORAGE_KEY);
    return null;
  }
  return state;
}

export function saveAiMatch(
  state: MatchState,
  storage?: StorageLike | null,
): boolean {
  const target = resolveStorage(storage);
  const payload: StoredAiMatch = {
    version: AI_STORAGE_SCHEMA_VERSION,
    state,
  };
  let serialized: string;
  try {
    serialized = JSON.stringify(payload);
  } catch {
    return false;
  }
  return safeSetItem(target, AI_MATCH_STORAGE_KEY, serialized);
}

export function clearAiMatch(storage?: StorageLike | null): boolean {
  return safeRemoveItem(resolveStorage(storage), AI_MATCH_STORAGE_KEY);
}

export function loadAiHistory(storage?: StorageLike | null): MatchHistory {
  const target = resolveStorage(storage);
  const raw = safeGetItem(target, AI_HISTORY_STORAGE_KEY);
  if (raw === null) {
    return createEmptyAiHistory();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    safeRemoveItem(target, AI_HISTORY_STORAGE_KEY);
    return createEmptyAiHistory();
  }

  const history = parseMatchHistory(parsed);
  if (history === null) {
    safeRemoveItem(target, AI_HISTORY_STORAGE_KEY);
    return createEmptyAiHistory();
  }
  return history;
}

export function recordCompletedMatch(
  state: MatchState,
  options?: RecordCompletedMatchOptions,
): MatchHistory {
  const target = resolveStorage(options?.storage);
  const current = loadAiHistory(target);

  if (state.phase !== 'MATCH_OVER' || state.winner === null) {
    return current;
  }

  if (current.entries.some((entry) => entry.matchId === state.matchId)) {
    return current;
  }

  const playerTotal = getTotalScore(state.playerScores);
  const aiTotal = getTotalScore(state.aiScores);
  const winner = computeWinnerFromTotals(playerTotal, aiTotal);

  const nextEntry: MatchHistoryEntry = {
    matchId: state.matchId,
    completedAt: options?.completedAt ?? new Date().toISOString(),
    difficulty: state.difficulty,
    firstActor: state.firstActor,
    playerTotal,
    aiTotal,
    winner,
    playerScores: cloneScorecard(state.playerScores),
    aiScores: cloneScorecard(state.aiScores),
  };

  const nextEntries = [nextEntry, ...current.entries].slice(
    0,
    MAX_AI_HISTORY_ENTRIES,
  );

  const nextStats: MatchHistoryStats = {
    wins: current.stats.wins + (winner === 'PLAYER_WIN' ? 1 : 0),
    losses: current.stats.losses + (winner === 'AI_WIN' ? 1 : 0),
    draws: current.stats.draws + (winner === 'DRAW' ? 1 : 0),
  };

  const nextHistory: MatchHistory = {
    version: AI_STORAGE_SCHEMA_VERSION,
    stats: nextStats,
    entries: nextEntries,
  };

  try {
    safeSetItem(target, AI_HISTORY_STORAGE_KEY, JSON.stringify(nextHistory));
  } catch {
    // Graceful degradation on serialization failure
  }

  return nextHistory;
}

export function clearAiHistory(storage?: StorageLike | null): boolean {
  return safeRemoveItem(resolveStorage(storage), AI_HISTORY_STORAGE_KEY);
}

export function loadAiPrefs(storage?: StorageLike | null): AiPrefs {
  const target = resolveStorage(storage);
  const raw = safeGetItem(target, AI_PREFS_STORAGE_KEY);
  if (raw === null) {
    return createDefaultAiPrefs();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    safeRemoveItem(target, AI_PREFS_STORAGE_KEY);
    return createDefaultAiPrefs();
  }

  const prefs = parseAiPrefs(parsed);
  if (prefs === null) {
    safeRemoveItem(target, AI_PREFS_STORAGE_KEY);
    return createDefaultAiPrefs();
  }
  return prefs;
}

export function saveAiPrefs(
  prefs: AiPrefs,
  storage?: StorageLike | null,
): boolean {
  const target = resolveStorage(storage);
  let serialized: string;
  try {
    serialized = JSON.stringify({
      version: AI_STORAGE_SCHEMA_VERSION,
      aiSpeed: prefs.aiSpeed,
      preferredDifficulty: prefs.preferredDifficulty,
    });
  } catch {
    return false;
  }
  return safeSetItem(target, AI_PREFS_STORAGE_KEY, serialized);
}
