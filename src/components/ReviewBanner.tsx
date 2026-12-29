import type { ActionEvaluation } from '../engine/solver/dp';
import {
  formatDeltaEv,
  formatTurnActionInline,
  getReviewTier,
} from './coachFormat';

export interface ReviewBannerProps {
  evaluation: ActionEvaluation | null;
  isEnabled: boolean;
}

export function ReviewBanner({ evaluation, isEnabled }: ReviewBannerProps) {
  if (!isEnabled || evaluation === null) {
    return null;
  }

  const tier = getReviewTier(evaluation.evLoss);
  const deltaText = formatDeltaEv(evaluation.evLoss);
  const bestLabel = formatTurnActionInline(evaluation.bestAction);

  let tierLabel: string;
  if (tier === 'optimal') {
    tierLabel = '最優決策 / Optimal';
  } else if (tier === 'minor') {
    tierLabel = '小幅損耗 / Minor Loss';
  } else {
    tierLabel = '關鍵失誤 / Mistake';
  }

  return (
    <aside
      className={`review-banner review-banner--${tier}`}
      role="status"
      aria-live="polite"
      aria-label="行動後覆盤 / Post-Action Review"
    >
      <div className="review-banner-head">
        <span className="review-tier-badge">{tierLabel}</span>
        <strong className="review-delta">{deltaText}</strong>
      </div>
      {tier !== 'optimal' && (
        <p className="review-best">
          最佳建議 / Best: <span>{bestLabel}</span>
        </p>
      )}
    </aside>
  );
}
