import type { MouseEvent } from 'react';
import { useI18n } from '../i18n/useI18n';

export interface GameOverBannerProps {
  totalScore: number;
  isNewBest: boolean;
  canUndo: boolean;
  onUndoLastScore: () => void;
  onPlayAgain: () => void;
  onInspectBoard: () => void;
}

const MAX_TOTAL_SCORE = 315;

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function GameOverBanner({
  totalScore,
  isNewBest,
  canUndo,
  onUndoLastScore,
  onPlayAgain,
  onInspectBoard,
}: GameOverBannerProps) {
  const { t } = useI18n();

  return (
    <div
      className="cw-modal-backdrop"
      role="presentation"
      onClick={onInspectBoard}
    >
      <section
        className="cw-modal cw-modal--compact cw-end-card"
        role="dialog"
        aria-modal="true"
        aria-label={t.gameOver.soloAria}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="cw-end-head">
          <h2 className="cw-end-title">{t.gameOver.soloTitle}</h2>
          {isNewBest && (
            <span className="cw-mode-badge cw-mode-badge--resume">
              {t.gameOver.newBest}
            </span>
          )}
        </div>

        <div className="cw-end-score-box">
          <span className="cw-end-score-label">{t.gameOver.finalScore}</span>
          <strong className="cw-end-score-num">
            {totalScore}
            <span className="cw-end-score-max"> / {MAX_TOTAL_SCORE}</span>
          </strong>
        </div>

        <div className="cw-end-actions">
          <button
            type="button"
            className="cw-btn cw-btn--primary"
            onClick={(event) => {
              blurOnPointerClick(event);
              onPlayAgain();
            }}
          >
            {t.gameOver.playAgain}
          </button>
          <button
            type="button"
            className="cw-btn cw-btn--secondary"
            onClick={(event) => {
              blurOnPointerClick(event);
              onInspectBoard();
            }}
          >
            {t.gameOver.inspectBoard}
          </button>
          {canUndo && (
            <button
              type="button"
              className="cw-btn cw-btn--ghost"
              onClick={(event) => {
                blurOnPointerClick(event);
                onUndoLastScore();
              }}
            >
              {t.gameOver.undoLast}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
