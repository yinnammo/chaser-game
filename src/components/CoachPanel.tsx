import { useEffect, useMemo, type MouseEvent } from 'react';
import { getTotalScore, scorecardToBitmask } from '../engine/scoring';
import {
  evaluateTurnOptions,
  TERMINAL_MASK,
  type TurnAction,
} from '../engine/solver/dp';
import { PRECOMPUTED_EV_TABLE } from '../engine/solver/evTable';
import type { Dice, DiceLocks, Scorecard } from '../engine/types';
import { useI18n } from '../i18n/useI18n';
import {
  formatDeltaEv,
  formatEvValue,
  formatTurnActionText,
} from './coachFormat';

export interface CoachPanelProps {
  scores: Scorecard;
  dice: Dice;
  rollsUsed: 0 | 1 | 2 | 3;
  phase: 'AWAITING_FIRST_ROLL' | 'IN_TURN' | 'GAME_OVER';
  isAiTurn?: boolean;
  isExpanded: boolean;
  reviewEnabled: boolean;
  onClose: () => void;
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
  onClose,
  onToggleReviewEnabled,
  onSuggestLocks,
}: CoachPanelProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!isExpanded) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExpanded, onClose]);

  const currentTotal = getTotalScore(scores);
  const mask = scorecardToBitmask(scores);

  // Strict zero-compute guard when closed or during AI turn.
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

  if (!isExpanded) {
    return null;
  }

  const remainingEv =
    !isAiTurn && phase === 'AWAITING_FIRST_ROLL'
      ? (PRECOMPUTED_EV_TABLE[mask] ?? 0)
      : null;

  const bestEv = topActions?.[0]?.ev ?? null;

  const handleToggleReview = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    onToggleReviewEnabled();
  };

  const handleApplySuggestion = (
    event: MouseEvent<HTMLButtonElement>,
    locks: DiceLocks,
  ) => {
    blurOnPointerClick(event);
    onSuggestLocks(locks);
    onClose();
  };

  return (
    <div
      className="tavern-modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="tavern-modal tavern-coach-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="coach-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="tavern-modal-header">
          <div className="coach-sheet-title-wrap">
            <h2 id="coach-modal-title" className="tavern-modal-title">
              {t.coach.title}
            </h2>
            <span className="tavern-advisory-pill">{t.coach.advisory}</span>
          </div>
          <button
            type="button"
            className="tavern-modal-close"
            aria-label={t.coach.closeAria}
            onClick={(event) => {
              blurOnPointerClick(event);
              onClose();
            }}
          >
            ×
          </button>
        </div>

        <div className="tavern-modal-body coach-sheet-body">
          <div className="coach-review-row">
            <span className="settings-label">{t.coach.postMoveReview}</span>
            <button
              type="button"
              className={
                reviewEnabled
                  ? 'tavern-seg-btn tavern-seg-btn--active'
                  : 'tavern-seg-btn'
              }
              aria-pressed={reviewEnabled}
              onClick={handleToggleReview}
            >
              {reviewEnabled ? t.coach.on : t.coach.off}
            </button>
          </div>

          {isAiTurn && phase !== 'GAME_OVER' && (
            <p className="tavern-coach-msg">{t.coach.aiPaused}</p>
          )}

          {phase === 'GAME_OVER' && (
            <p className="tavern-coach-msg">{t.coach.gameOver(currentTotal)}</p>
          )}

          {!isAiTurn &&
            phase === 'AWAITING_FIRST_ROLL' &&
            remainingEv !== null && (
              <div className="tavern-coach-stats">
                <div className="tavern-coach-stat">
                  <span className="tavern-coach-stat-label">
                    {t.coach.remainingEv}
                  </span>
                  <strong className="tavern-coach-stat-val">
                    {formatEvValue(remainingEv)}
                  </strong>
                </div>
                <div className="tavern-coach-stat">
                  <span className="tavern-coach-stat-label">
                    {t.coach.projectedFinal}
                  </span>
                  <strong className="tavern-coach-stat-val">
                    {formatEvValue(currentTotal + remainingEv)}
                  </strong>
                </div>
              </div>
            )}

          {!isAiTurn &&
            phase === 'IN_TURN' &&
            topActions !== null &&
            bestEv !== null && (
              <>
                <div className="tavern-coach-projected">
                  <span className="tavern-coach-stat-label">
                    {t.coach.optimalProjected}
                  </span>
                  <strong className="tavern-coach-stat-val">
                    {formatEvValue(currentTotal + bestEv)}
                  </strong>
                </div>

                <ol className="tavern-coach-list" aria-label={t.coach.top3Aria}>
                  {topActions.map((action, index) => {
                    const rank = index + 1;
                    const isBest = rank === 1;
                    const labelText = formatTurnActionText(action, t);
                    const expectedTotal = currentTotal + action.ev;
                    const isReroll = action.type === 'REROLL';

                    const key =
                      action.type === 'SCORE'
                        ? `score-${action.category}`
                        : `reroll-${action.keepValues.join('')}`;

                    const content = (
                      <>
                        <div className="tavern-coach-item-main">
                          <span
                            className={
                              isBest
                                ? 'tavern-coach-rank tavern-coach-rank--best'
                                : 'tavern-coach-rank'
                            }
                          >
                            {isBest ? '#1' : `#${rank}`}
                          </span>
                          <span className="tavern-coach-item-text">
                            {labelText}
                          </span>
                        </div>
                        <div className="tavern-coach-item-meta">
                          <span className="tavern-coach-total">
                            {t.coach.evPrefix(formatEvValue(expectedTotal))}
                          </span>
                          <span
                            className={
                              isBest
                                ? 'tavern-coach-delta tavern-coach-delta--best'
                                : 'tavern-coach-delta'
                            }
                          >
                            {formatDeltaEv(action.evLoss)}
                          </span>
                        </div>
                      </>
                    );

                    return (
                      <li key={key}>
                        {isReroll ? (
                          <button
                            type="button"
                            className={
                              isBest
                                ? 'tavern-coach-option tavern-coach-option--best tavern-coach-option--btn'
                                : 'tavern-coach-option tavern-coach-option--btn'
                            }
                            onClick={(event) =>
                              handleApplySuggestion(
                                event,
                                action.suggestedLocks,
                              )
                            }
                          >
                            {content}
                          </button>
                        ) : (
                          <div
                            className={
                              isBest
                                ? 'tavern-coach-option tavern-coach-option--best'
                                : 'tavern-coach-option'
                            }
                          >
                            {content}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>

                <p className="tavern-coach-tip">{t.coach.tip}</p>
              </>
            )}
        </div>
      </div>
    </div>
  );
}
