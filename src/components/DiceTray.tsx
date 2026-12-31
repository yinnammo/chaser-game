import type { MouseEvent } from 'react';
import type { Dice, DiceLocks, DieIndex } from '../engine/types';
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
  const isVsAi = mode === 'vs-ai';
  const rollsRemaining = isGameOver ? 0 : 3 - rollsUsed;

  const allLocked =
    !isUnrolled &&
    !isGameOver &&
    locked[0] &&
    locked[1] &&
    locked[2] &&
    locked[3] &&
    locked[4];

  let primaryLabel: string;
  let primaryDisabled: boolean;
  let isPrimaryNewGame = false;

  if (isGameOver) {
    primaryLabel = isVsAi ? 'NEW MATCH' : 'PLAY AGAIN';
    primaryDisabled = !onNewGame;
    isPrimaryNewGame = true;
  } else if (isAiTurn) {
    primaryLabel = 'AI TURN...';
    primaryDisabled = true;
  } else if (!isUnrolled && rollsUsed === 3) {
    primaryLabel = 'PICK A SCORE';
    primaryDisabled = true;
  } else if (!canRoll && allLocked) {
    primaryLabel = 'UNLOCK A DIE';
    primaryDisabled = true;
  } else {
    primaryLabel = `ROLL · ${rollsRemaining} LEFT`;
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
    <section className="tavern-dice-dock" aria-label="Dice Tray">
      <div className="tavern-dice-row" role="group" aria-label="5 Dice">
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
            title={canUndo ? 'Undo last score (Z)' : 'No score to undo'}
            onClick={handleUndoClick}
          >
            Undo
          </button>
        ) : (
          <button
            type="button"
            className="tavern-secondary-btn"
            disabled={!isAiTurn}
            title={isAiTurn ? 'Skip AI turn animation' : 'Available during AI turn'}
            onClick={handleSkipClick}
          >
            Skip
          </button>
        )}
      </div>
    </section>
  );
}
