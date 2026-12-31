import type { MouseEvent } from 'react';
import type { MatchState } from '../engine/matchReducer';
import { getAllCategoryPreviews } from '../engine/scoring';
import type { CategoryId } from '../engine/types';
import { useI18n } from '../i18n/useI18n';
import { BEAN_CATEGORIES, SPECIAL_CATEGORIES } from './categoryMeta';

export interface MatchScorecardTableProps {
  state: MatchState;
  onCommitCategory: (category: CategoryId) => void;
  onRequestZeroConfirm: (category: CategoryId) => void;
}

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function MatchScorecardTable({
  state,
  onCommitCategory,
  onRequestZeroConfirm,
}: MatchScorecardTableProps) {
  const { t } = useI18n();
  const isPlayerInteractive =
    state.activeActor === 'PLAYER' && state.phase === 'IN_TURN';
  const previews = isPlayerInteractive
    ? getAllCategoryPreviews(state.dice, state.playerScores)
    : null;

  const lastAiScoredCategory: CategoryId | null =
    state.lastAiStep?.type === 'SCORE' ? state.lastAiStep.category : null;

  const handleCategoryClick = (
    event: MouseEvent<HTMLButtonElement>,
    category: CategoryId,
    projectedScore: number,
  ) => {
    blurOnPointerClick(event);
    if (projectedScore === 0) {
      onRequestZeroConfirm(category);
      return;
    }
    onCommitCategory(category);
  };

  const renderRow = (category: CategoryId) => {
    const meta = t.categories[category];
    const playerCommitted = state.playerScores[category];
    const aiCommitted = state.aiScores[category];
    const preview = previews !== null ? previews[category] : null;
    const isPlayerCommitted = playerCommitted !== null;
    const isPreviewing = !isPlayerCommitted && preview !== null;
    const isZeroPreview = isPreviewing && preview === 0;
    const isAiLastScored =
      aiCommitted !== null && lastAiScoredCategory === category;

    return (
      <div key={category} className="tavern-match-row">
        {isPreviewing ? (
          <button
            type="button"
            className={
              isZeroPreview
                ? 'tavern-cell tavern-cell--player tavern-cell--preview-zero'
                : 'tavern-cell tavern-cell--player tavern-cell--preview'
            }
            aria-label={
              isZeroPreview
                ? t.scorecard.scoreZeroAria(meta.label)
                : t.scorecard.scorePtsAria(meta.label, preview)
            }
            onClick={(event) => handleCategoryClick(event, category, preview)}
          >
            <span className="tavern-cell-text">
              <span className="tavern-cell-label">{meta.label}</span>
              <span className="tavern-cell-sub">{meta.subLabel}</span>
            </span>
            <span className="tavern-cell-value">{preview}</span>
          </button>
        ) : (
          <div
            className={
              isPlayerCommitted
                ? playerCommitted === 0
                  ? 'tavern-cell tavern-cell--player tavern-cell--committed tavern-cell--committed-zero'
                  : 'tavern-cell tavern-cell--player tavern-cell--committed'
                : 'tavern-cell tavern-cell--player tavern-cell--empty'
            }
            aria-label={
              isPlayerCommitted
                ? t.scorecard.committedAria(
                    `${t.scorecard.you} ${meta.label}`,
                    playerCommitted,
                  )
                : t.scorecard.emptyAria(`${t.scorecard.you} ${meta.label}`)
            }
          >
            <span className="tavern-cell-text">
              <span className="tavern-cell-label">{meta.label}</span>
              <span className="tavern-cell-sub">{meta.subLabel}</span>
            </span>
            <span className="tavern-cell-value">
              {isPlayerCommitted ? playerCommitted : '—'}
            </span>
          </div>
        )}

        <div
          className={
            isAiLastScored
              ? 'tavern-ai-cell tavern-ai-cell--latest'
              : aiCommitted !== null
                ? aiCommitted === 0
                  ? 'tavern-ai-cell tavern-ai-cell--zero'
                  : 'tavern-ai-cell tavern-ai-cell--committed'
                : 'tavern-ai-cell tavern-ai-cell--empty'
          }
          aria-label={
            aiCommitted !== null
              ? `${t.scorecard.committedAria(`${t.scorecard.ai} ${meta.label}`, aiCommitted)}${isAiLastScored ? ` (${t.scorecard.latest})` : ''}`
              : t.scorecard.emptyAria(`${t.scorecard.ai} ${meta.label}`)
          }
        >
          <span className="tavern-ai-value">
            {aiCommitted !== null ? aiCommitted : '—'}
          </span>
          {isAiLastScored && (
            <span className="tavern-ai-latest-dot" aria-hidden="true" />
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="tavern-scorecard" aria-label={t.scorecard.matchAria}>
      <div className="tavern-scorecard-cols">
        <div className="tavern-col">
          <div className="tavern-col-head tavern-col-head--match">
            <span className="tavern-col-title">{t.scorecard.specials}</span>
            <span className="tavern-col-actor tavern-col-actor--you">
              {t.scorecard.you}
            </span>
            <span className="tavern-col-actor tavern-col-actor--ai">
              {t.scorecard.ai}
            </span>
          </div>
          <div className="tavern-col-rows">
            {SPECIAL_CATEGORIES.map(renderRow)}
          </div>
        </div>

        <div className="tavern-col">
          <div className="tavern-col-head tavern-col-head--match">
            <span className="tavern-col-title">{t.scorecard.beans}</span>
            <span className="tavern-col-actor tavern-col-actor--you">
              {t.scorecard.you}
            </span>
            <span className="tavern-col-actor tavern-col-actor--ai">
              {t.scorecard.ai}
            </span>
          </div>
          <div className="tavern-col-rows">
            {BEAN_CATEGORIES.map(renderRow)}
          </div>
        </div>
      </div>
    </section>
  );
}
