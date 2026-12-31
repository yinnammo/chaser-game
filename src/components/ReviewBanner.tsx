import type { MouseEvent } from 'react';
import type { ActionEvaluation } from '../engine/solver/dp';
import { useI18n } from '../i18n/useI18n';
import {
  formatDeltaEv,
  formatTurnActionText,
  getReviewTier,
} from './coachFormat';

export interface ReviewBannerProps {
  evaluation: ActionEvaluation | null;
  isEnabled: boolean;
  onDismiss: () => void;
}

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function ReviewBanner({
  evaluation,
  isEnabled,
  onDismiss,
}: ReviewBannerProps) {
  const { t } = useI18n();

  if (!isEnabled || evaluation === null) {
    return null;
  }

  const tier = getReviewTier(evaluation.evLoss);
  const deltaText = formatDeltaEv(evaluation.evLoss);
  const bestLabel = formatTurnActionText(evaluation.bestAction, t);

  let tierLabel: string;
  if (tier === 'optimal') {
    tierLabel = t.coach.optimal;
  } else if (tier === 'minor') {
    tierLabel = t.coach.minorLoss;
  } else {
    tierLabel = t.coach.mistake;
  }

  return (
    <aside
      className={`tavern-review-toast tavern-review-toast--${tier}`}
      role="status"
      aria-live="polite"
      aria-label={t.coach.reviewAria}
    >
      <div className="tavern-review-content">
        <span className="tavern-review-tier">{tierLabel}</span>
        <strong className="tavern-review-delta">{deltaText}</strong>
        {tier !== 'optimal' && (
          <span className="tavern-review-best">
            {t.coach.bestPrefix(bestLabel)}
          </span>
        )}
      </div>
      <button
        type="button"
        className="tavern-review-close"
        aria-label={t.coach.dismissReviewAria}
        onClick={(event) => {
          blurOnPointerClick(event);
          onDismiss();
        }}
      >
        ×
      </button>
    </aside>
  );
}
