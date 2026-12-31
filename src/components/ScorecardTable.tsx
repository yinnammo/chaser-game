import type { MouseEvent } from 'react';
import { getAllCategoryPreviews } from '../engine/scoring';
import type { CategoryId, GameState } from '../engine/types';
import {
  BEAN_CATEGORIES,
  CATEGORY_META,
  SPECIAL_CATEGORIES,
} from './categoryMeta';

export interface ScorecardTableProps {
  state: GameState;
  onCommitCategory: (category: CategoryId) => void;
  onRequestZeroConfirm: (category: CategoryId) => void;
}

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function ScorecardTable({
  state,
  onCommitCategory,
  onRequestZeroConfirm,
}: ScorecardTableProps) {
  const isInteractivePhase = state.phase === 'IN_TURN';
  const previews = isInteractivePhase
    ? getAllCategoryPreviews(state.dice, state.scores)
    : null;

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

  const renderCell = (category: CategoryId) => {
    const meta = CATEGORY_META[category];
    const committed = state.scores[category];
    const preview = previews !== null ? previews[category] : null;
    const isCommitted = committed !== null;
    const isPreviewing = !isCommitted && preview !== null;
    const isZeroPreview = isPreviewing && preview === 0;

    if (isPreviewing) {
      return (
        <button
          key={category}
          type="button"
          className={
            isZeroPreview
              ? 'tavern-cell tavern-cell--solo tavern-cell--preview-zero'
              : 'tavern-cell tavern-cell--solo tavern-cell--preview'
          }
          aria-label={
            isZeroPreview
              ? `Score ${meta.label} for 0 points (requires confirmation)`
              : `Score ${meta.label} for ${preview} points`
          }
          onClick={(event) => handleCategoryClick(event, category, preview)}
        >
          <span className="tavern-cell-text">
            <span className="tavern-cell-label">{meta.label}</span>
            <span className="tavern-cell-sub">{meta.subLabel}</span>
          </span>
          <span className="tavern-cell-value">{preview}</span>
        </button>
      );
    }

    return (
      <div
        key={category}
        className={
          isCommitted
            ? committed === 0
              ? 'tavern-cell tavern-cell--solo tavern-cell--committed tavern-cell--committed-zero'
              : 'tavern-cell tavern-cell--solo tavern-cell--committed'
            : 'tavern-cell tavern-cell--solo tavern-cell--empty'
        }
        aria-label={
          isCommitted
            ? `${meta.label}: ${committed} points`
            : `${meta.label}: empty`
        }
      >
        <span className="tavern-cell-text">
          <span className="tavern-cell-label">{meta.label}</span>
          <span className="tavern-cell-sub">{meta.subLabel}</span>
        </span>
        <span className="tavern-cell-value">
          {isCommitted ? committed : '—'}
        </span>
      </div>
    );
  };

  return (
    <section
      className="tavern-scorecard"
      aria-label="Scorecard"
    >
      <div className="tavern-scorecard-cols">
        <div className="tavern-col">
          <div className="tavern-col-head">
            <span className="tavern-col-title">SPECIALS</span>
            <span className="tavern-col-sub">PTS</span>
          </div>
          <div className="tavern-col-rows">
            {SPECIAL_CATEGORIES.map(renderCell)}
          </div>
        </div>

        <div className="tavern-col">
          <div className="tavern-col-head">
            <span className="tavern-col-title">BEANS</span>
            <span className="tavern-col-sub">PTS</span>
          </div>
          <div className="tavern-col-rows">
            {BEAN_CATEGORIES.map(renderCell)}
          </div>
        </div>
      </div>
    </section>
  );
}
