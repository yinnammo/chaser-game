import { useEffect, useId, useRef, type MouseEvent } from 'react';
import { CATEGORY_ORDER } from '../engine/types';
import type { MatchHistory } from '../storage/aiMatchStorage';
import { CATEGORY_META } from './categoryMeta';

export interface MatchHistoryDrawerProps {
  isOpen: boolean;
  history: MatchHistory;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), summary, [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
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

export function MatchHistoryDrawer({
  isOpen,
  history,
  onClose,
}: MatchHistoryDrawerProps) {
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
              Match History
            </h2>
            <p className="cw-drawer-subtitle">Last 10 Vs. AI matches</p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="tavern-modal-close"
            aria-label="Close match history"
            onClick={(event) => {
              blurOnPointerClick(event);
              onClose();
            }}
          >
            ×
          </button>
        </div>

        <div className="cw-stats-row" aria-label="Lifetime Record">
          <div className="cw-stat-box">
            <span className="cw-stat-box-label">WINS</span>
            <strong className="cw-stat-box-val cw-stat-box-val--win">
              {history.stats.wins}
            </strong>
          </div>
          <div className="cw-stat-box">
            <span className="cw-stat-box-label">LOSSES</span>
            <strong className="cw-stat-box-val cw-stat-box-val--loss">
              {history.stats.losses}
            </strong>
          </div>
          <div className="cw-stat-box">
            <span className="cw-stat-box-label">DRAWS</span>
            <strong className="cw-stat-box-val">{history.stats.draws}</strong>
          </div>
        </div>

        <div className="cw-drawer-body">
          {history.entries.length === 0 ? (
            <div className="cw-history-empty">
              <p className="cw-history-empty-title">No matches yet</p>
              <p className="cw-history-empty-text">
                Finish a 12-round Vs. AI match to record results here.
              </p>
            </div>
          ) : (
            <ul className="cw-history-list">
              {history.entries.map((entry, index) => {
                const outcomeLabel =
                  entry.winner === 'PLAYER_WIN'
                    ? 'W'
                    : entry.winner === 'AI_WIN'
                      ? 'L'
                      : 'D';
                const outcomeClass =
                  entry.winner === 'PLAYER_WIN'
                    ? 'cw-outcome cw-outcome--win'
                    : entry.winner === 'AI_WIN'
                      ? 'cw-outcome cw-outcome--loss'
                      : 'cw-outcome cw-outcome--draw';
                const diffLabel =
                  entry.difficulty === 'master' ? 'MST' : 'STD';

                return (
                  <li key={entry.matchId} className="cw-history-item">
                    <details className="cw-history-details">
                      <summary className="cw-history-summary">
                        <span className="cw-history-left">
                          <span className="cw-history-idx">#{index + 1}</span>
                          <span className={outcomeClass}>{outcomeLabel}</span>
                          <span className="cw-history-diff">{diffLabel}</span>
                          <span className="cw-history-date">
                            {formatCompletedAt(entry.completedAt)}
                          </span>
                        </span>
                        <span className="cw-history-right">
                          <strong className="cw-history-score">
                            {entry.playerTotal} : {entry.aiTotal}
                          </strong>
                        </span>
                      </summary>

                      <table className="cw-match-breakdown">
                        <thead>
                          <tr>
                            <th scope="col">Category</th>
                            <th scope="col">You</th>
                            <th scope="col">AI</th>
                          </tr>
                        </thead>
                        <tbody>
                          {CATEGORY_ORDER.map((category) => {
                            const meta = CATEGORY_META[category];
                            const pVal = entry.playerScores[category];
                            const aVal = entry.aiScores[category];
                            return (
                              <tr key={category}>
                                <th scope="row">{meta.label}</th>
                                <td
                                  className={
                                    pVal === 0 ? 'cw-val-zero' : undefined
                                  }
                                >
                                  {pVal === null ? '—' : pVal}
                                </td>
                                <td
                                  className={
                                    aVal === 0 ? 'cw-val-zero' : undefined
                                  }
                                >
                                  {aVal === null ? '—' : aVal}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
