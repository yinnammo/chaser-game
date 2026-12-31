import type { TurnAction } from '../engine/solver/dp';
import type { Messages } from '../i18n/messages';

export const OPTIMAL_EV_LOSS_THRESHOLD = 0.005;
export const MINOR_LOSS_THRESHOLD = 1.5;

export type ReviewTier = 'optimal' | 'minor' | 'mistake';

export function getReviewTier(evLoss: number): ReviewTier {
  if (evLoss <= OPTIMAL_EV_LOSS_THRESHOLD) {
    return 'optimal';
  }
  if (evLoss <= MINOR_LOSS_THRESHOLD) {
    return 'minor';
  }
  return 'mistake';
}

export function formatEvValue(value: number): string {
  const normalized = Object.is(value, -0) ? 0 : value;
  return normalized.toFixed(2);
}

export function formatDeltaEv(evLoss: number): string {
  if (evLoss <= OPTIMAL_EV_LOSS_THRESHOLD) {
    return 'ΔEV 0.00';
  }
  return `ΔEV -${evLoss.toFixed(2)}`;
}

export function formatTurnActionText(action: TurnAction, t: Messages): string {
  if (action.type === 'REROLL') {
    const keepCount = action.keepValues.length;
    if (keepCount === 0) {
      return t.coach.rerollAll;
    }
    return t.coach.keepReroll(action.keepValues.join(', '), 5 - keepCount);
  }

  return t.coach.scoreAction(
    t.categories[action.category].label,
    action.immediateScore,
  );
}
