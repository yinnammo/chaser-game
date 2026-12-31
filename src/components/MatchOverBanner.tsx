import type { MouseEvent } from 'react';
import type { AiDifficulty, MatchWinner } from '../engine/matchReducer';
import { useI18n } from '../i18n/useI18n';

export interface MatchOverBannerProps {
  winner: MatchWinner;
  playerTotal: number;
  aiTotal: number;
  difficulty: AiDifficulty;
  onRematch: () => void;
  onInspectBoard: () => void;
}

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function MatchOverBanner({
  winner,
  playerTotal,
  aiTotal,
  difficulty,
  onRematch,
  onInspectBoard,
}: MatchOverBannerProps) {
  const { t } = useI18n();

  let title: string;
  let variantClass: string;
  if (winner === 'PLAYER_WIN') {
    title = t.gameOver.win;
    variantClass = 'cw-end-card--win';
  } else if (winner === 'AI_WIN') {
    title = t.gameOver.loss;
    variantClass = 'cw-end-card--loss';
  } else {
    title = t.gameOver.draw;
    variantClass = 'cw-end-card--draw';
  }

  const difficultyLabel =
    difficulty === 'master' ? t.settings.master : t.settings.standard;

  return (
    <div
      className="cw-modal-backdrop"
      role="presentation"
      onClick={onInspectBoard}
    >
      <section
        className={`cw-modal cw-modal--compact cw-end-card ${variantClass}`}
        role="dialog"
        aria-modal="true"
        aria-label={t.gameOver.matchAria}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="cw-end-head">
          <h2 className="cw-end-title">{title}</h2>
          <span className="cw-mode-badge">{difficultyLabel}</span>
        </div>

        <div className="cw-end-match-grid">
          <div className="cw-end-player-box cw-end-player-box--you">
            <span className="cw-end-score-label">{t.scoreStrip.you}</span>
            <strong className="cw-end-match-num">{playerTotal}</strong>
          </div>
          <span className="cw-end-vs" aria-hidden="true">
            :
          </span>
          <div className="cw-end-player-box cw-end-player-box--ai">
            <span className="cw-end-score-label">{t.scoreStrip.ai}</span>
            <strong className="cw-end-match-num">{aiTotal}</strong>
          </div>
        </div>

        <div className="cw-end-actions">
          <button
            type="button"
            className="cw-btn cw-btn--primary"
            onClick={(event) => {
              blurOnPointerClick(event);
              onRematch();
            }}
          >
            {t.gameOver.newMatch}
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
        </div>
      </section>
    </div>
  );
}
