import { describe, expect, it } from 'vitest';
import type { StorageLike } from './persistence';
import {
  COACH_PREFS_SCHEMA_VERSION,
  COACH_PREFS_STORAGE_KEY,
  createDefaultCoachPrefs,
  loadCoachPrefs,
  saveCoachPrefs,
  type CoachPrefs,
} from './coachPrefs';

function createMemoryStorage(initial?: Record<string, string>): StorageLike & {
  dump: () => Record<string, string>;
} {
  const store = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    getItem(key: string): string | null {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
    removeItem(key: string): void {
      store.delete(key);
    },
    dump(): Record<string, string> {
      return Object.fromEntries(store.entries());
    },
  };
}

function createThrowingStorage(): StorageLike {
  return {
    getItem(): string | null {
      throw new Error('storage read failed');
    },
    setItem(): void {
      throw new Error('storage write failed');
    },
    removeItem(): void {
      throw new Error('storage remove failed');
    },
  };
}

describe('coachPrefs storage', () => {
  it('uses isolated chaser:v1:coachPrefs key and schema version 1', () => {
    expect(COACH_PREFS_STORAGE_KEY).toBe('chaser:v1:coachPrefs');
    expect(COACH_PREFS_SCHEMA_VERSION).toBe(1);
  });

  it('returns default { version: 1, reviewEnabled: true } when storage is empty or null', () => {
    const storage = createMemoryStorage();
    expect(createDefaultCoachPrefs()).toEqual({
      version: 1,
      reviewEnabled: true,
    });
    expect(loadCoachPrefs(storage)).toEqual({
      version: 1,
      reviewEnabled: true,
    });
    expect(loadCoachPrefs(null)).toEqual({
      version: 1,
      reviewEnabled: true,
    });
  });

  it('persists and loads CoachPrefs via round-trip without touching other keys', () => {
    const storage = createMemoryStorage({
      'chaser:v1:currentGame': '{"untouched":true}',
      'chaser:v1:history': '{"untouched":true}',
    });

    const prefs: CoachPrefs = { version: 1, reviewEnabled: false };
    expect(saveCoachPrefs(prefs, storage)).toBe(true);
    expect(loadCoachPrefs(storage)).toEqual({
      version: 1,
      reviewEnabled: false,
    });
    expect(storage.getItem('chaser:v1:currentGame')).toBe('{"untouched":true}');
    expect(storage.getItem('chaser:v1:history')).toBe('{"untouched":true}');

    expect(saveCoachPrefs({ version: 1, reviewEnabled: true }, storage)).toBe(
      true,
    );
    expect(loadCoachPrefs(storage)).toEqual({
      version: 1,
      reviewEnabled: true,
    });
  });

  it('falls back to default and removes corrupted entries', () => {
    const malformedCases = [
      '{not-json',
      'null',
      '[]',
      '"hello"',
      JSON.stringify({ version: 2, reviewEnabled: false }),
      JSON.stringify({ version: 1, reviewEnabled: 'false' }),
      JSON.stringify({ version: 1 }),
      JSON.stringify({ version: 1, reviewEnabled: false, extra: true }),
    ];

    for (const raw of malformedCases) {
      const storage = createMemoryStorage({
        [COACH_PREFS_STORAGE_KEY]: raw,
      });
      expect(loadCoachPrefs(storage)).toEqual({
        version: 1,
        reviewEnabled: true,
      });
      expect(storage.getItem(COACH_PREFS_STORAGE_KEY)).toBeNull();
    }
  });

  it('resists StorageLike exceptions on read, write, and remove', () => {
    const throwing = createThrowingStorage();
    expect(loadCoachPrefs(throwing)).toEqual({
      version: 1,
      reviewEnabled: true,
    });
    expect(saveCoachPrefs({ version: 1, reviewEnabled: false }, throwing)).toBe(
      false,
    );
    expect(saveCoachPrefs({ version: 1, reviewEnabled: false }, null)).toBe(
      false,
    );
  });
});
