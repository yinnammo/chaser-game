import type { MouseEvent } from 'react';
import type { MatchHistoryStats } from '../storage/aiMatchStorage';

export interface ModeSelectScreenProps {
  readonly hasSoloProgress: boolean;
  readonly soloTurn: number;
  readonly bestScore: number | null;
  readonly hasMatchProgress: boolean;
  readonly matchRound: number;
  readonly aiStats: MatchHistoryStats;
  readonly onSelectSolo: (event: MouseEvent<HTMLButtonElement>) => void;
  readonly onSelectVsAi: (event: MouseEvent<HTMLButtonElement>) => void;
}

export function ModeSelectScreen({
  hasSoloProgress,
  soloTurn,
  bestScore,
  hasMatchProgress,
  matchRound,
  aiStats,
  onSelectSolo,
  onSelectVsAi,
}: ModeSelectScreenProps) {
  const totalMatches = aiStats.wins + aiStats.losses + aiStats.draws;

  const soloBadgeText = hasSoloProgress
    ? `In Progress · R${soloTurn}/12`
    : bestScore !== null
      ? `Best: ${bestScore}`
      : 'Start';

  const aiBadgeText = hasMatchProgress
    ? `In Progress · R${matchRound}/12`
    : totalMatches > 0
      ? `${aiStats.wins}W · ${aiStats.losses}L · ${aiStats.draws}D`
      : 'Start';

  return (
    <div className="cw-viewport">
      <main className="cw-shell cw-landing">
        <header className="cw-landing-hero">
          <div className="cw-landing-die" aria-hidden="true">
            <svg viewBox="0 0 100 100" width="44" height="44">
              <rect
                x="4"
                y="4"
                width="92"
                height="92"
                rx="18"
                fill="#FFFFFF"
                stroke="#D6CFC2"
                strokeWidth="4"
              />
              <circle cx="28" cy="28" r="9" fill="#1C1917" />
              <circle cx="72" cy="28" r="9" fill="#1C1917" />
              <circle cx="50" cy="50" r="10" fill="#B91C1C" />
              <circle cx="28" cy="72" r="9" fill="#1C1917" />
              <circle cx="72" cy="72" r="9" fill="#1C1917" />
            </svg>
          </div>
          <h1 className="cw-landing-title">Chaser</h1>
          <p className="cw-landing-subtitle">
            12-round tabletop dice game · Exact EV coach &amp; dual AI
          </p>
        </header>

        <section className="cw-mode-cards" aria-label="Select Game Mode">
          <button
            type="button"
            className="cw-mode-card"
            onClick={onSelectSolo}
          >
            <div className="cw-mode-card-head">
              <span className="cw-mode-card-title">Solo Mode</span>
              <span
                className={
                  hasSoloProgress
                    ? 'cw-mode-badge cw-mode-badge--resume'
                    : 'cw-mode-badge'
                }
              >
                {soloBadgeText}
              </span>
            </div>
            <p className="cw-mode-card-desc">
              Chase the 315-pt max with undo support and live EV coaching.
            </p>
          </button>

          <button
            type="button"
            className="cw-mode-card cw-mode-card--ai"
            onClick={onSelectVsAi}
          >
            <div className="cw-mode-card-head">
              <span className="cw-mode-card-title">Vs. AI Mode</span>
              <span
                className={
                  hasMatchProgress
                    ? 'cw-mode-badge cw-mode-badge--ai-resume'
                    : 'cw-mode-badge cw-mode-badge--ai'
                }
              >
                {aiBadgeText}
              </span>
            </div>
            <p className="cw-mode-card-desc">
              Alternating 12-round match against Standard (~145) or Master (~175) AI.
            </p>
          </button>
        </section>

        <details className="cw-quick-rules">
          <summary className="cw-quick-rules-summary">Quick Rules</summary>
          <ul className="cw-quick-rules-list">
            <li>12 rounds, up to 3 rolls per turn. Max score: 315.</li>
            <li>
              Unlike Yahtzee: <strong>no upper bonus</strong> and{' '}
              <strong>no 3-of-a-kind</strong>.
            </li>
            <li>
              <strong>Choice</strong> requires at least <strong>2 pairs</strong> (sum of all 5).
            </li>
            <li>
              <strong>Straight</strong> (1-2-3-4-5) = <strong>40</strong>,{' '}
              <strong>Even Str.</strong> (2-3-4-5-6) = <strong>30</strong>,{' '}
              <strong>Chase Off</strong> (5 of a kind) = <strong>50</strong>.
            </li>
          </ul>
        </details>
      </main>
    </div>
  );
}
