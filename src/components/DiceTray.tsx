import type { MouseEvent } from 'react';
import type { Dice, DiceLocks, DieIndex } from '../engine/types';
import { useI18n } from '../i18n/useI18n';
import { DieFace } from './DieFace';

export interface DiceTrayProps {
  mode: 'solo' | 'vs-ai';
  dice: Dice;
  locked: DiceLocks;
  rollsUsed: 0 | 1 | 2 | 3;
  isUnrolled: boolean;
  isGameOver: boolean;
  isAiTurn?: boolean;
  canRoll: boolean;
  canToggle: boolean;
  canUndo: boolean;
  suggestedLocks?: DiceLocks | null;
  onRoll: () => void;
  onToggleLock: (index: DieIndex) => void;
  onUndo: () => void;
  onSkipAiTurn?: () => void;
  onNewGame?: () => void;
}

const DIE_INDICES: readonly DieIndex[] = [0, 1, 2, 3, 4];

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function DiceTray({
  mode,
  dice,
  locked,
  rollsUsed,
  isUnrolled,
  isGameOver,
  isAiTurn = false,
  canRoll,
  canToggle,
  canUndo,
  suggestedLocks = null,
  onRoll,
  onToggleLock,
  onUndo,
  onSkipAiTurn,
  onNewGame,
}: DiceTrayProps) {
  const { t } = useI18n();
  const isVsAi = mode === 'vs-ai';
  const rollsRemaining = isGameOver ? 0 : 3 - rollsUsed;

  const heldCount =
    (locked[0] ? 1 : 0) +
    (locked[1] ? 1 : 0) +
    (locked[2] ? 1 : 0) +
    (locked[3] ? 1 : 0) +
    (locked[4] ? 1 : 0);

  const allLocked = !isUnrolled && !isGameOver && heldCount === 5;

  let holdHintText = '';
  let holdHintActive = false;
  if (!isGameOver) {
    if (isAiTurn) {
      holdHintText = t.dice.hintAiTurn;
    } else if (isUnrolled || rollsUsed === 0) {
      holdHintText = t.dice.hintUnrolled;
    } else if (rollsUsed === 3) {
      holdHintText = t.dice.hintPickScore;
    } else if (heldCount === 0) {
      holdHintText = t.dice.hintTapToHold;
    } else {
      holdHintText = t.dice.hintHeldCount(heldCount);
      holdHintActive = true;
    }
  }

  let primaryLabel: string;
  let primaryDisabled: boolean;
  let isPrimaryNewGame = false;

  if (isGameOver) {
    primaryLabel = isVsAi ? t.dice.newMatch : t.dice.playAgain;
    primaryDisabled = !onNewGame;
    isPrimaryNewGame = true;
  } else if (isAiTurn) {
    primaryLabel = t.dice.aiTurnBtn;
    primaryDisabled = true;
  } else if (!isUnrolled && rollsUsed === 3) {
    primaryLabel = t.dice.pickScore;
    primaryDisabled = true;
  } else if (!canRoll && allLocked) {
    primaryLabel = t.dice.unlockDie;
    primaryDisabled = true;
  } else {
    primaryLabel = t.dice.rollLeft(rollsRemaining);
    primaryDisabled = !canRoll;
  }

  const handlePrimaryClick = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    if (isPrimaryNewGame && onNewGame) {
      onNewGame();
      return;
    }
    onRoll();
  };

  const handleUndoClick = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    onUndo();
  };

  const handleSkipClick = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    if (onSkipAiTurn) {
      onSkipAiTurn();
    }
  };

  return (
    <section className="tavern-dice-dock" aria-label={t.dice.trayAria}>
      <p
        className={
          holdHintActive
            ? 'tavern-hold-hint tavern-hold-hint--active'
            : 'tavern-hold-hint'
        }
        aria-live="polite"
      >
        {holdHintText}
      </p>

      <div className="tavern-dice-row" role="group" aria-label={t.dice.groupAria}>
        {DIE_INDICES.map((index) => (
          <DieFace
            key={index}
            index={index}
            value={dice[index]}
            isLocked={locked[index]}
            isSuggested={!isAiTurn && (suggestedLocks?.[index] ?? false)}
            isUnrolled={isUnrolled}
            canToggle={canToggle}
            onToggle={onToggleLock}
          />
        ))}
      </div>

      <div className="tavern-action-row">
        <button
          type="button"
          className="tavern-roll-btn"
          disabled={primaryDisabled}
          onClick={handlePrimaryClick}
        >
          {primaryLabel}
        </button>

        {!isVsAi ? (
          <button
            type="button"
            className="tavern-secondary-btn"
            disabled={!canUndo}
            title={canUndo ? t.dice.undoTitleActive : t.dice.undoTitleDisabled}
            onClick={handleUndoClick}
          >
            {t.dice.undo}
          </button>
        ) : (
          <button
            type="button"
            className="tavern-secondary-btn"
            disabled={!isAiTurn}
            title={isAiTurn ? t.dice.skipTitleActive : t.dice.skipTitleDisabled}
            onClick={handleSkipClick}
          >
            {t.dice.skip}
          </button>
        )}
      </div>
    </section>
  );
}
