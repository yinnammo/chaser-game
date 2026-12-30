import { useMemo, type MouseEvent } from 'react';
import { getTotalScore, scorecardToBitmask } from '../engine/scoring';
import {
  evaluateTurnOptions,
  TERMINAL_MASK,
  type TurnAction,
} from '../engine/solver/dp';
import { PRECOMPUTED_EV_TABLE } from '../engine/solver/evTable';
import type { Dice, DiceLocks, Scorecard } from '../engine/types';
import {
  formatDeltaEv,
  formatEvValue,
  formatTurnActionLabel,
} from './coachFormat';

export interface CoachPanelProps {
  scores: Scorecard;
  dice: Dice;
  rollsUsed: 0 | 1 | 2 | 3;
  phase: 'AWAITING_FIRST_ROLL' | 'IN_TURN' | 'GAME_OVER';
  isAiTurn?: boolean;
  isExpanded: boolean;
  reviewEnabled: boolean;
  onToggleExpanded: () => void;
  onToggleReviewEnabled: () => void;
  onSuggestLocks: (locks: DiceLocks | null) => void;
}

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function CoachPanel({
  scores,
  dice,
  rollsUsed,
  phase,
  isAiTurn = false,
  isExpanded,
  reviewEnabled,
  onToggleExpanded,
  onToggleReviewEnabled,
  onSuggestLocks,
}: CoachPanelProps) {
  const currentTotal = getTotalScore(scores);
  const mask = scorecardToBitmask(scores);

  const topActions = useMemo<readonly TurnAction[] | null>(() => {
    if (
      !isExpanded ||
      isAiTurn ||
      phase !== 'IN_TURN' ||
      rollsUsed === 0 ||
      mask === TERMINAL_MASK
    ) {
      return null;
    }
    return evaluateTurnOptions(
      mask,
      dice,
      rollsUsed,
      PRECOMPUTED_EV_TABLE,
    ).slice(0, 3);
  }, [isExpanded, isAiTurn, phase, mask, dice, rollsUsed]);

  const handleTogglePeek = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    onToggleExpanded();
  };

  const handleToggleReview = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    onToggleReviewEnabled();
  };

  const remainingEv =
    isExpanded && !isAiTurn && phase === 'AWAITING_FIRST_ROLL'
      ? (PRECOMPUTED_EV_TABLE[mask] ?? 0)
      : null;

  const bestEv = topActions?.[0]?.ev ?? null;

  return (
    <section
      className="coach-panel"
      aria-label="策略教練 / Strategy Coach"
    >
      <div className="coach-header">
        <div className="coach-title-group">
          <span className="section-title">策略教練 / Strategy Coach</span>
          <span className="coach-advisory-tag">僅供參考 / Advisory</span>
        </div>

        <div className="coach-controls">
          <button
            type="button"
            className={
              reviewEnabled
                ? 'btn btn--coach btn--coach-active'
                : 'btn btn--coach'
            }
            aria-pressed={reviewEnabled}
            onClick={handleToggleReview}
          >
            {reviewEnabled
              ? '行動後覆盤：開 / Review: ON'
              : '行動後覆盤：關 / Review: OFF'}
          </button>

          <button
            type="button"
            className="btn btn--coach"
            aria-expanded={isExpanded}
            aria-controls="coach-panel-body"
            onClick={handleTogglePeek}
          >
            {isExpanded ? '收合建議 / Hide' : '展開建議 / Peek Optimal'}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div id="coach-panel-body" className="coach-body">
          {isAiTurn && phase !== 'GAME_OVER' && (
            <p className="coach-message">
              AI 回合進行中 / AI turn in progress
            </p>
          )}

          {phase === 'GAME_OVER' && (
            <p className="coach-message">
              本局已結束，最終總分 {currentTotal} 分。 / Game Over (Final:{' '}
              {currentTotal}).
            </p>
          )}

          {!isAiTurn && phase === 'AWAITING_FIRST_ROLL' && remainingEv !== null && (
            <div className="coach-summary-grid">
              <div className="coach-stat">
                <span className="coach-stat-label">
                  剩餘期望值 / Remaining EV
                </span>
                <strong className="coach-stat-value">
                  {formatEvValue(remainingEv)}
                </strong>
              </div>
              <div className="coach-stat">
                <span className="coach-stat-label">
                  預估最終總分 / Projected Total
                </span>
                <strong className="coach-stat-value">
                  {formatEvValue(currentTotal + remainingEv)}
                </strong>
              </div>
            </div>
          )}

          {!isAiTurn && phase === 'IN_TURN' && topActions !== null && bestEv !== null && (
            <>
              <div className="coach-summary-row">
                <span className="coach-stat-label">
                  預估最佳最終總分 / Projected Optimal Final
                </span>
                <strong className="coach-projected-value">
                  {formatEvValue(currentTotal + bestEv)}
                </strong>
              </div>

              <ol className="coach-options" aria-label="最佳前三項建議">
                {topActions.map((action, index) => {
                  const rank = index + 1;
                  const isBest = rank === 1;
                  const label = formatTurnActionLabel(action);
                  const expectedTotal = currentTotal + action.ev;
                  const isReroll = action.type === 'REROLL';

                  const classNames = ['coach-option'];
                  if (isBest) {
                    classNames.push('coach-option--best');
                  }
                  if (isReroll) {
                    classNames.push('coach-option--reroll');
                  }

                  return (
                    <li
                      key={
                        action.type === 'SCORE'
                          ? `score-${action.category}`
                          : `reroll-${action.keepValues.join('')}`
                      }
                      className={classNames.join(' ')}
                      tabIndex={isReroll ? 0 : undefined}
                      onMouseEnter={
                        isReroll
                          ? () => onSuggestLocks(action.suggestedLocks)
                          : undefined
                      }
                      onMouseLeave={
                        isReroll ? () => onSuggestLocks(null) : undefined
                      }
                      onFocus={
                        isReroll
                          ? () => onSuggestLocks(action.suggestedLocks)
                          : undefined
                      }
                      onBlur={
                        isReroll ? () => onSuggestLocks(null) : undefined
                      }
                    >
                      <div className="coach-option-main">
                        <span
                          className={
                            isBest
                              ? 'coach-rank coach-rank--best'
                              : 'coach-rank'
                          }
                        >
                          {isBest ? '#1 最佳 / Best' : `#${rank}`}
                        </span>
                        <div className="coach-option-labels">
                          <span className="coach-option-zh">{label.zh}</span>
                          <span className="coach-option-en">{label.en}</span>
                        </div>
                      </div>

                      <div className="coach-option-metrics">
                        <span className="coach-option-total">
                          總預期 {formatEvValue(expectedTotal)}
                        </span>
                        <span
                          className={
                            isBest
                              ? 'coach-delta coach-delta--best'
                              : 'coach-delta'
                          }
                        >
                          {formatDeltaEv(action.evLoss)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <p className="coach-hint">
                提示：滑鼠移至或鍵盤聚焦「保留」建議項目，可在骰子盤顯示虛線「建議保留」外框（不會自動修改鎖定）。
              </p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
