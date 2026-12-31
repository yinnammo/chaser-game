import type { MouseEvent } from 'react';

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
        aria-label="Game Over Summary"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="cw-end-head">
          <h2 className="cw-end-title">Game Over</h2>
          {isNewBest && (
            <span className="cw-mode-badge cw-mode-badge--resume">
              New Best!
            </span>
          )}
        </div>

        <div className="cw-end-score-box">
          <span className="cw-end-score-label">FINAL SCORE</span>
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
            Play Again
          </button>
          <button
            type="button"
            className="cw-btn cw-btn--secondary"
            onClick={(event) => {
              blurOnPointerClick(event);
              onInspectBoard();
            }}
          >
            Inspect Board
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
              Undo Last Score
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
