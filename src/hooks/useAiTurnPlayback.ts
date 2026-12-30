import { useEffect, useRef } from 'react';
import type { MatchState } from '../engine/matchReducer';
import type { AiSpeed } from '../storage/aiMatchStorage';

export const AI_SPEED_DELAY_MS: Record<AiSpeed, number> = {
  normal: 550,
  fast: 150,
};

export interface UseAiTurnPlaybackOptions {
  readonly state: MatchState;
  readonly enabled: boolean;
  readonly speed: AiSpeed;
  readonly onStep: () => void;
}

export function useAiTurnPlayback({
  state,
  enabled,
  speed,
  onStep,
}: UseAiTurnPlaybackOptions): void {
  const onStepRef = useRef<() => void>(onStep);

  useEffect(() => {
    onStepRef.current = onStep;
  });

  const shouldStep =
    enabled && state.activeActor === 'AI' && state.phase !== 'MATCH_OVER';
  const delayMs = AI_SPEED_DELAY_MS[speed];
  const hasPendingReroll = state.pendingAiReroll !== null;
  const { matchId, round, phase, rollsUsed } = state;

  useEffect(() => {
    if (!shouldStep) {
      return;
    }

    // Includes the initial coin-toss beat when firstActor === 'AI' at round 1
    // (phase === 'AWAITING_FIRST_ROLL', rollsUsed === 0) before AI's first roll.
    const timerId = window.setTimeout(() => {
      onStepRef.current();
    }, delayMs);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [shouldStep, delayMs, matchId, round, phase, rollsUsed, hasPendingReroll]);
}
