import type { MouseEvent } from 'react';
import type { ActionEvaluation } from '../engine/solver/dp';
import {
  formatDeltaEv,
  formatTurnActionInline,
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
  if (!isEnabled || evaluation === null) {
    return null;
  }

  const tier = getReviewTier(evaluation.evLoss);
  const deltaText = formatDeltaEv(evaluation.evLoss);
  const bestLabel = formatTurnActionInline(evaluation.bestAction);

  let tierLabel: string;
  if (tier === 'optimal') {
    tierLabel = 'Optimal';
  } else if (tier === 'minor') {
    tierLabel = 'Minor Loss';
  } else {
    tierLabel = 'Mistake';
  }

  return (
    <aside
      className={`tavern-review-toast tavern-review-toast--${tier}`}
      role="status"
      aria-live="polite"
      aria-label="Post-move Review"
    >
      <div className="tavern-review-content">
        <span className="tavern-review-tier">{tierLabel}</span>
        <strong className="tavern-review-delta">{deltaText}</strong>
        {tier !== 'optimal' && (
          <span className="tavern-review-best">Best: {bestLabel}</span>
        )}
      </div>
      <button
        type="button"
        className="tavern-review-close"
        aria-label="Dismiss review"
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
