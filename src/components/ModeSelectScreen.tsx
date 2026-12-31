import type { MouseEvent } from 'react';
import { useI18n } from '../i18n/useI18n';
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

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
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
  const { locale, t, toggleLocale } = useI18n();
  const totalMatches = aiStats.wins + aiStats.losses + aiStats.draws;

  const soloBadgeText = hasSoloProgress
    ? t.landing.inProgress(soloTurn)
    : bestScore !== null
      ? t.landing.best(bestScore)
      : t.landing.start;

  const aiBadgeText = hasMatchProgress
    ? t.landing.inProgress(matchRound)
    : totalMatches > 0
      ? t.landing.record(aiStats.wins, aiStats.losses, aiStats.draws)
      : t.landing.start;

  return (
    <div className="cw-viewport">
      <main className="cw-shell cw-landing">
        <button
          type="button"
          className="cw-lang-pill"
          aria-label={t.landing.toggleLangAria}
          onClick={(event) => {
            blurOnPointerClick(event);
            toggleLocale();
          }}
        >
          <span className={locale === 'zh-TW' ? 'cw-lang-opt--active' : ''}>
            中
          </span>
          <span className="cw-lang-sep" aria-hidden="true">
            /
          </span>
          <span className={locale === 'en' ? 'cw-lang-opt--active' : ''}>
            EN
          </span>
        </button>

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
          <p className="cw-landing-subtitle">{t.landing.subtitle}</p>
        </header>

        <section className="cw-mode-cards" aria-label={t.settings.mode}>
          <button
            type="button"
            className="cw-mode-card"
            onClick={onSelectSolo}
          >
            <div className="cw-mode-card-head">
              <span className="cw-mode-card-title">{t.landing.soloTitle}</span>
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
            <p className="cw-mode-card-desc">{t.landing.soloDesc}</p>
          </button>

          <button
            type="button"
            className="cw-mode-card cw-mode-card--ai"
            onClick={onSelectVsAi}
          >
            <div className="cw-mode-card-head">
              <span className="cw-mode-card-title">{t.landing.vsAiTitle}</span>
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
            <p className="cw-mode-card-desc">{t.landing.vsAiDesc}</p>
          </button>
        </section>

        <details className="cw-quick-rules">
          <summary className="cw-quick-rules-summary">
            {t.landing.quickRules}
          </summary>
          <ul className="cw-quick-rules-list">
            <li>{t.landing.rulesLine1}</li>
            <li>
              {t.landing.rulesLine2Before}
              <strong>{t.landing.rulesLine2NoUpper}</strong>
              {t.landing.rulesLine2Middle}
              <strong>{t.landing.rulesLine2NoThree}</strong>
            </li>
            <li>
              {t.landing.rulesLine3Before}
              <strong>{t.landing.rulesLine3Choice}</strong>
              {t.landing.rulesLine3Middle}
              <strong>{t.landing.rulesLine3TwoPairs}</strong>
              {t.landing.rulesLine3After}
            </li>
            <li>
              <strong>{t.landing.rulesLine4Straight}</strong> ·{' '}
              <strong>{t.landing.rulesLine4Even}</strong> ·{' '}
              <strong>{t.landing.rulesLine4Chase}</strong>
            </li>
          </ul>
        </details>
      </main>
    </div>
  );
}
