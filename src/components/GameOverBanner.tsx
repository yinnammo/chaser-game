import type { MouseEvent } from 'react';

export interface GameOverBannerProps {
  totalScore: number;
  isNewBest: boolean;
  canUndo: boolean;
  onUndoLastScore: () => void;
  onPlayAgain: () => void;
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
}: GameOverBannerProps) {
  const handleUndoClick = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    onUndoLastScore();
  };

  const handlePlayAgainClick = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    onPlayAgain();
  };

  return (
    <section
      className="game-over-banner"
      aria-label="本局結算 / Game Over Summary"
      aria-live="polite"
    >
      <div className="game-over-content">
        <div className="game-over-headings">
          <h2 className="game-over-title">本局結束 / Game Over</h2>
          {isNewBest && (
            <span className="new-best-badge">
              新個人最佳 / New Personal Best
            </span>
          )}
        </div>

        <p className="game-over-score">
          <span className="game-over-score-label">最終總分 / Final Score</span>
          <strong className="game-over-score-value">{totalScore}</strong>
          <span className="game-over-score-max"> / {MAX_TOTAL_SCORE}</span>
        </p>
      </div>

      <div className="game-over-actions">
        {canUndo && (
          <button
            type="button"
            className="btn btn--secondary"
            onClick={handleUndoClick}
          >
            撤回最後填格 / Undo Last Score
          </button>
        )}
        <button
          type="button"
          className="btn btn--primary"
          onClick={handlePlayAgainClick}
        >
          再玩一局 / Play Again
        </button>
      </div>
    </section>
  );
}
