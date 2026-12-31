import { useEffect, useId, useRef, type MouseEvent } from 'react';
import { CATEGORY_ORDER } from '../engine/types';
import { useI18n } from '../i18n/useI18n';
import type { GameHistory } from '../storage/persistence';

export interface HistoryDrawerProps {
  isOpen: boolean;
  history: GameHistory;
  onClose: () => void;
}

const MAX_TOTAL_SCORE = 315;

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), summary, [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function formatCompletedAt(isoString: string, dateLocale: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat(dateLocale, {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function HistoryDrawer({
  isOpen,
  history,
  onClose,
}: HistoryDrawerProps) {
  const { t } = useI18n();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const dialog = dialogRef.current;
      if (dialog === null) {
        return;
      }

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (first === undefined || last === undefined) {
        return;
      }

      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (previousFocus !== null && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="cw-drawer-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="cw-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="cw-drawer-header">
          <div>
            <h2 id={titleId} className="cw-drawer-title">
              {t.history.soloTitle}
            </h2>
            <p className="cw-drawer-subtitle">{t.history.soloSubtitle}</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="tavern-modal-close"
            aria-label={t.history.closeAria}
            onClick={(event) => {
              blurOnPointerClick(event);
              onClose();
            }}
          >
            ×
          </button>
        </div>

        <div className="cw-history-best">
          <span className="cw-history-best-label">
            {t.history.personalBest}
          </span>
          <strong className="cw-history-best-val">
            {history.bestScore === null
              ? '—'
              : `${history.bestScore} / ${MAX_TOTAL_SCORE}`}
          </strong>
        </div>

        <div className="cw-drawer-body">
          {history.entries.length === 0 ? (
            <div className="cw-history-empty">
              <p className="cw-history-empty-title">
                {t.history.soloEmptyTitle}
              </p>
              <p className="cw-history-empty-text">
                {t.history.soloEmptyText}
              </p>
            </div>
          ) : (
            <ul className="cw-history-list">
              {history.entries.map((entry, index) => (
                <li key={entry.gameId} className="cw-history-item">
                  <details className="cw-history-details">
                    <summary className="cw-history-summary">
                      <span className="cw-history-left">
                        <span className="cw-history-idx">#{index + 1}</span>
                        <span className="cw-history-date">
                          {formatCompletedAt(entry.completedAt, t.dateLocale)}
                        </span>
                      </span>
                      <span className="cw-history-right">
                        <strong className="cw-history-score">
                          {entry.totalScore}
                        </strong>
                        <span className="cw-history-max">
                          {' '}
                          / {MAX_TOTAL_SCORE}
                        </span>
                      </span>
                    </summary>

                    <dl className="cw-breakdown">
                      {CATEGORY_ORDER.map((category) => {
                        const meta = t.categories[category];
                        const value = entry.scorecard[category];
                        return (
                          <div key={category} className="cw-breakdown-row">
                            <dt>{meta.label}</dt>
                            <dd
                              className={
                                value === 0 ? 'cw-val-zero' : undefined
                              }
                            >
                              {value === null ? '—' : value}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
