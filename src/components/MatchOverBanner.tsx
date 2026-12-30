import type { MouseEvent } from 'react';
import type { AiDifficulty, MatchWinner } from '../engine/matchReducer';

export interface MatchOverBannerProps {
  winner: MatchWinner;
  playerTotal: number;
  aiTotal: number;
  difficulty: AiDifficulty;
  onRematch: () => void;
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
}: MatchOverBannerProps) {
  let title: string;
  let bannerClass = 'game-over-banner match-over-banner';
  if (winner === 'PLAYER_WIN') {
    title = '你贏了 / Victory';
    bannerClass += ' match-over-banner--win';
  } else if (winner === 'AI_WIN') {
    title = 'AI 獲勝 / Defeat';
    bannerClass += ' match-over-banner--loss';
  } else {
    title = '平手 / Draw';
    bannerClass += ' match-over-banner--draw';
  }

  const difficultyLabel =
    difficulty === 'master' ? '大師 / Master' : '標準 / Standard';

  const handleRematchClick = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    onRematch();
  };

  return (
    <section
      className={bannerClass}
      aria-label="對戰結算 / Match Over Summary"
      aria-live="polite"
    >
      <div className="game-over-content">
        <div className="game-over-headings">
          <h2 className="game-over-title">{title}</h2>
          <span className="match-difficulty-badge">{difficultyLabel}</span>
        </div>

        <p className="game-over-score">
          <span className="game-over-score-label">最終比分 / Final Score</span>
          <strong className="game-over-score-value">
            你 {playerTotal} : AI {aiTotal}
          </strong>
        </p>
      </div>

      <div className="game-over-actions">
        <button
          type="button"
          className="btn btn--primary"
          onClick={handleRematchClick}
        >
          再戰一局 / Rematch
        </button>
      </div>
    </section>
  );
}
