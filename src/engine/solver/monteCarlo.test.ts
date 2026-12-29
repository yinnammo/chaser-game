import { describe, expect, it } from 'vitest';
import { PRECOMPUTED_EV_TABLE } from './evTable';
import { runMonteCarloVerification } from './monteCarlo';

describe('Monte Carlo Convergence Gate (monteCarlo.ts)', () => {
  it('converges to V[0] within |zScore| < 3.0 across 50,000 full games through gameReducer', () => {
    const result = runMonteCarloVerification({
      games: 50_000,
      seed: 20261230,
      evTable: PRECOMPUTED_EV_TABLE,
    });

    console.info(
      [
        '[Monte Carlo 50,000 Games]',
        `V[0]=${result.expectedEv.toFixed(6)}`,
        `mean=${result.mean.toFixed(6)}`,
        `stdDev=${result.stdDev.toFixed(6)}`,
        `SE=${result.standardError.toFixed(6)}`,
        `zScore=${result.zScore.toFixed(4)}`,
        `min=${result.minScore}`,
        `max=${result.maxScore}`,
        `elapsedMs=${result.elapsedMs.toFixed(1)}`,
      ].join(' | '),
    );

    expect(result.games).toBe(50_000);
    expect(result.minScore).toBeGreaterThanOrEqual(0);
    expect(result.maxScore).toBeLessThanOrEqual(315);
    expect(Number.isFinite(result.zScore)).toBe(true);
    expect(Math.abs(result.zScore)).toBeLessThan(3.0);
  }, 60_000);
});
