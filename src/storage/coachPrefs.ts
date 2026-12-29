import type { StorageLike } from './persistence';

export const COACH_PREFS_STORAGE_KEY = 'chaser:v1:coachPrefs';
export const COACH_PREFS_SCHEMA_VERSION = 1;

export interface CoachPrefs {
  readonly version: typeof COACH_PREFS_SCHEMA_VERSION;
  readonly reviewEnabled: boolean;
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

function parseCoachPrefs(value: unknown): CoachPrefs | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const keys = Object.keys(value);
  if (keys.length !== 2) {
    return null;
  }
  if (value.version !== COACH_PREFS_SCHEMA_VERSION) {
    return null;
  }
  if (typeof value.reviewEnabled !== 'boolean') {
    return null;
  }
  return {
    version: COACH_PREFS_SCHEMA_VERSION,
    reviewEnabled: value.reviewEnabled,
  };
}

export function createDefaultCoachPrefs(): CoachPrefs {
  return {
    version: COACH_PREFS_SCHEMA_VERSION,
    reviewEnabled: true,
  };
}

export function loadCoachPrefs(storage?: StorageLike | null): CoachPrefs {
  const target = resolveStorage(storage);
  const raw = safeGetItem(target, COACH_PREFS_STORAGE_KEY);
  if (raw === null) {
    return createDefaultCoachPrefs();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    safeRemoveItem(target, COACH_PREFS_STORAGE_KEY);
    return createDefaultCoachPrefs();
  }

  const prefs = parseCoachPrefs(parsed);
  if (prefs === null) {
    safeRemoveItem(target, COACH_PREFS_STORAGE_KEY);
    return createDefaultCoachPrefs();
  }
  return prefs;
}

export function saveCoachPrefs(
  prefs: CoachPrefs,
  storage?: StorageLike | null,
): boolean {
  const target = resolveStorage(storage);
  let serialized: string;
  try {
    serialized = JSON.stringify({
      version: COACH_PREFS_SCHEMA_VERSION,
      reviewEnabled: prefs.reviewEnabled,
    });
  } catch {
    return false;
  }
  return safeSetItem(target, COACH_PREFS_STORAGE_KEY, serialized);
}
