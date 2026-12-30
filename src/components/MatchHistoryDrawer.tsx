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
              對戰紀錄 / Match History
            </h2>
            <p className="drawer-subtitle">保留最近 10 場對戰明細（累計戰績不截斷）</p>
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

        <div className="match-stats-card" aria-label="累計戰績 / Record">
          <div className="match-stat-item">
            <span className="match-stat-label">勝 / W</span>
            <strong className="match-stat-value">{history.stats.wins}</strong>
          </div>
          <div className="match-stat-item">
            <span className="match-stat-label">敗 / L</span>
            <strong className="match-stat-value">{history.stats.losses}</strong>
          </div>
          <div className="match-stat-item">
            <span className="match-stat-label">平手 / D</span>
            <strong className="match-stat-value">{history.stats.draws}</strong>
          </div>
        </div>

        <div className="history-list-wrap">
          {history.entries.length === 0 ? (
            <div className="history-empty">
              <p className="history-empty-title">尚無對戰紀錄</p>
              <p className="history-empty-text">
                完成一場 12 回合的人機對戰後，結果將自動儲存於此。
              </p>
            </div>
          ) : (
            <ul className="history-list">
              {history.entries.map((entry, index) => {
                const outcomeLabel =
                  entry.winner === 'PLAYER_WIN'
                    ? '勝 / W'
                    : entry.winner === 'AI_WIN'
                      ? '敗 / L'
                      : '平 / D';
                const outcomeClass =
                  entry.winner === 'PLAYER_WIN'
                    ? 'match-outcome-badge match-outcome-badge--win'
                    : entry.winner === 'AI_WIN'
                      ? 'match-outcome-badge match-outcome-badge--loss'
                      : 'match-outcome-badge match-outcome-badge--draw';
                const difficultyLabel =
                  entry.difficulty === 'master' ? '大師' : '標準';

                return (
                  <li key={entry.matchId} className="history-item">
                    <details className="history-details">
                      <summary className="history-summary">
                        <span className="history-summary-left">
                          <span className="history-index">#{index + 1}</span>
                          <span className={outcomeClass}>{outcomeLabel}</span>
                          <span className="match-history-diff">
                            {difficultyLabel}
                          </span>
                          <span className="history-date">
                            {formatCompletedAt(entry.completedAt)}
                          </span>
                        </span>
                        <span className="history-summary-right">
                          <strong className="history-score">
                            {entry.playerTotal} : {entry.aiTotal}
                          </strong>
                        </span>
                      </summary>

                      <div className="match-breakdown-wrap">
                        <table className="match-breakdown-table">
                          <thead>
                            <tr>
                              <th scope="col">項目</th>
                              <th scope="col">你</th>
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
                                  <th scope="row">
                                    {meta.zhLabel} / {meta.enLabel}
                                  </th>
                                  <td
                                    className={
                                      pVal === 0 ? 'val-zero' : undefined
                                    }
                                  >
                                    {pVal === null ? '—' : pVal}
                                  </td>
                                  <td
                                    className={
                                      aVal === 0 ? 'val-zero' : undefined
                                    }
                                  >
                                    {aVal === null ? '—' : aVal}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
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
