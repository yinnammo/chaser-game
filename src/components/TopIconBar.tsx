import type { MouseEvent } from 'react';
import { useI18n } from '../i18n/useI18n';

export interface TopIconBarProps {
  roundLabel: string;
  turnBadgeLabel: string;
  turnBadgeVariant: 'player' | 'ai' | 'over';
  isCoachOpen: boolean;
  isRulesOpen: boolean;
  isHistoryOpen: boolean;
  isSettingsOpen: boolean;
  onHome: (event: MouseEvent<HTMLButtonElement>) => void;
  onToggleRules: () => void;
  onToggleCoach: () => void;
  onToggleHistory: () => void;
  onToggleSettings: () => void;
}

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function TopIconBar({
  roundLabel,
  turnBadgeLabel,
  turnBadgeVariant,
  isCoachOpen,
  isRulesOpen,
  isHistoryOpen,
  isSettingsOpen,
  onHome,
  onToggleRules,
  onToggleCoach,
  onToggleHistory,
  onToggleSettings,
}: TopIconBarProps) {
  const { t } = useI18n();

  return (
    <header className="tavern-topbar">
      <div className="tavern-topbar-left">
        <button
          type="button"
          className="tavern-icon-btn"
          aria-label={t.topBar.home}
          title={t.topBar.home}
          onClick={(event) => {
            blurOnPointerClick(event);
            onHome(event);
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 10.5 12 3l9 7.5" />
            <path d="M5 9.5V20h14V9.5" />
          </svg>
        </button>

        <span
          className="tavern-round-pill"
          aria-label={t.topBar.roundAria(roundLabel)}
        >
          {roundLabel}
        </span>

        <span
          className={`tavern-turn-badge tavern-turn-badge--${turnBadgeVariant}`}
          aria-live="polite"
        >
          {turnBadgeLabel}
        </span>
      </div>

      <div
        className="tavern-topbar-right"
        role="toolbar"
        aria-label={t.topBar.controlsAria}
      >
        <button
          type="button"
          className={
            isRulesOpen
              ? 'tavern-icon-btn tavern-icon-btn--active'
              : 'tavern-icon-btn'
          }
          aria-label={t.topBar.rules}
          aria-expanded={isRulesOpen}
          aria-haspopup="dialog"
          title={t.topBar.rules}
          onClick={(event) => {
            blurOnPointerClick(event);
            onToggleRules();
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M9.6 9.3a2.6 2.6 0 0 1 5 .8c0 1.7-2.6 2.2-2.6 3.7" />
            <circle cx="12" cy="17.2" r="0.6" fill="currentColor" />
          </svg>
        </button>

        <button
          type="button"
          className={
            isCoachOpen
              ? 'tavern-icon-btn tavern-icon-btn--active'
              : 'tavern-icon-btn'
          }
          aria-label={t.topBar.coach}
          aria-expanded={isCoachOpen}
          aria-haspopup="dialog"
          title={t.topBar.coach}
          onClick={(event) => {
            blurOnPointerClick(event);
            onToggleCoach();
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 18h6" />
            <path d="M10 21h4" />
            <path d="M12 3a6 6 0 0 0-3.5 10.9c.7.5 1.1 1.2 1.2 2.1h4.6c.1-.9.5-1.6 1.2-2.1A6 6 0 0 0 12 3z" />
          </svg>
        </button>

        <button
          type="button"
          className={
            isHistoryOpen
              ? 'tavern-icon-btn tavern-icon-btn--active'
              : 'tavern-icon-btn'
          }
          aria-label={t.topBar.history}
          aria-expanded={isHistoryOpen}
          aria-haspopup="dialog"
          title={t.topBar.history}
          onClick={(event) => {
            blurOnPointerClick(event);
            onToggleHistory();
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
            <path d="M12 7v5l3 2" />
          </svg>
        </button>

        <button
          type="button"
          className={
            isSettingsOpen
              ? 'tavern-icon-btn tavern-icon-btn--active'
              : 'tavern-icon-btn'
          }
          aria-label={t.topBar.settings}
          aria-expanded={isSettingsOpen}
          aria-haspopup="dialog"
          title={t.topBar.settings}
          onClick={(event) => {
            blurOnPointerClick(event);
            onToggleSettings();
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z" />
          </svg>
        </button>
      </div>
    </header>
  );
}
