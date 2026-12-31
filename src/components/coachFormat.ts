import type { TurnAction } from '../engine/solver/dp';
import { CATEGORY_META } from './categoryMeta';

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

export function formatTurnActionLabel(action: TurnAction): {
  zh: string;
  en: string;
} {
  if (action.type === 'REROLL') {
    const keepCount = action.keepValues.length;
    if (keepCount === 0) {
      return {
        zh: 'Reroll all 5',
        en: 'Reroll all 5',
      };
    }
    const rerollCount = 5 - keepCount;
    const keptText = action.keepValues.join(', ');
    const text = `Keep [${keptText}], reroll ${rerollCount}`;
    return {
      zh: text,
      en: text,
    };
  }

  const meta = CATEGORY_META[action.category];
  const text = `Score ${meta.label} (${action.immediateScore} pts)`;
  return {
    zh: text,
    en: text,
  };
}

export function formatTurnActionInline(action: TurnAction): string {
  return formatTurnActionLabel(action).en;
}
