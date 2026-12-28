import { useEffect, useId, useRef, type MouseEvent } from 'react';
import { CATEGORY_ORDER } from '../engine/types';
import type { GameHistory } from '../storage/persistence';
import { CATEGORY_META } from './categoryMeta';

export interface HistoryDrawerProps {
  isOpen: boolean;
  history: GameHistory;
  onClose: () => void;
}

const MAX_TOTAL_SCORE = 315;

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), summary, [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const DATE_FORMATTER = new Intl.DateTimeFormat('zh-TW', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function formatCompletedAt(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return DATE_FORMATTER.format(date);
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

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  const handleCloseClick = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    onClose();
  };

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        className="history-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="drawer-header">
          <div>
            <h2 id={titleId} className="drawer-title">
              歷史紀錄 / History
            </h2>
            <p className="drawer-subtitle">保留最近 10 局完賽成績</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="btn btn--header"
            onClick={handleCloseClick}
          >
            關閉 / Close
          </button>
        </div>

        <div className="history-best-card">
          <span className="history-best-label">
            歷史個人最佳 / Personal Best
          </span>
          <strong className="history-best-value">
            {history.bestScore === null
              ? '—'
              : `${history.bestScore} / ${MAX_TOTAL_SCORE}`}
          </strong>
        </div>

        <div className="history-list-wrap">
          {history.entries.length === 0 ? (
            <div className="history-empty">
              <p className="history-empty-title">尚無完賽紀錄</p>
              <p className="history-empty-text">
                完成一局 12 回合的追擊者遊戲後，成績將自動儲存於此。
              </p>
            </div>
          ) : (
            <ul className="history-list">
              {history.entries.map((entry, index) => (
                <li key={entry.gameId} className="history-item">
                  <details className="history-details">
                    <summary className="history-summary">
                      <span className="history-summary-left">
                        <span className="history-index">#{index + 1}</span>
                        <span className="history-date">
                          {formatCompletedAt(entry.completedAt)}
                        </span>
                      </span>
                      <span className="history-summary-right">
                        <strong className="history-score">
                          {entry.totalScore}
                        </strong>
                        <span className="history-score-max">
                          {' '}
                          / {MAX_TOTAL_SCORE}
                        </span>
                      </span>
                    </summary>

                    <dl className="history-breakdown">
                      {CATEGORY_ORDER.map((category) => {
                        const meta = CATEGORY_META[category];
                        const value = entry.scorecard[category];
                        return (
                          <div key={category} className="history-breakdown-row">
                            <dt className="history-breakdown-cat">
                              {meta.zhLabel} / {meta.enLabel}
                            </dt>
                            <dd
                              className={
                                value === 0
                                  ? 'history-breakdown-val history-breakdown-val--zero'
                                  : 'history-breakdown-val'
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
