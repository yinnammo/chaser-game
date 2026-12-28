import { describe, expect, it } from 'vitest';

describe('toolchain smoke test', () => {
  it('runs Vitest in non-watch mode', () => {
    expect(1 + 1).toBe(2);
  });
});
