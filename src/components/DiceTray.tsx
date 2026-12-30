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

  let rollHint: string;
  if (isGameOver) {
    rollHint = isVsAi
      ? '對戰已結束，點擊「再戰一局 / Rematch」開始新對戰。'
      : '本局已結束，請開始新局或撤回最後填格。';
  } else if (isAiTurn) {
    rollHint = 'AI 回合進行中，骰子鎖定與擲骰暫停操作。';
  } else if (!isUnrolled && rollsUsed === 3) {
    rollHint = '本回合 3 次擲骰已用盡，請選擇計分格填寫。';
  } else if (!canRoll && allLocked) {
    rollHint = '已鎖定全部 5 顆骰子，請先解鎖至少 1 顆再擲骰。';
  } else if (isUnrolled) {
    rollHint = '點擊「擲骰」或按 Space 開始本回合。';
  } else {
    rollHint = '點擊骰子或按 1–5 鎖定要保留的點數，未鎖定者將於下次重擲。';
  }

  let undoTooltip: string;
  if (isVsAi) {
    undoTooltip = '對戰模式不支援撤回 / Undo disabled in Vs. AI';
  } else if (canUndo) {
    undoTooltip = '撤回上一步填格並恢復該回合骰面（快捷鍵：Z / Ctrl+Z）';
  } else if (!isUnrolled && !isGameOver) {
    undoTooltip = '擲骰後不可撤回上一步填格（防刷骰規則）';
  } else {
    undoTooltip = '目前沒有可撤回的填格';
  }

  const handleRollClick = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    onRoll();
  };

  const handleUndoClick = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    onUndo();
  };

  return (
    <section className="dice-tray" aria-label="骰子盤 / Dice Tray">
      <div className="dice-tray-header">
        <span className="section-title">
          {isAiTurn ? '骰子區 / Dice (AI 回合)' : '骰子區 / Dice'}
        </span>
        <span className="rolls-meta">
          {isGameOver
            ? isVsAi
              ? '對戰結束 / Match Over'
              : '本局結束 / Game Over'
            : `已擲 ${rollsUsed} / 3 次`}
        </span>
      </div>

      <div className="dice-row" role="group" aria-label="5 顆骰子">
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

      <div className="dice-controls">
        <button
          type="button"
          className="btn btn--primary"
          disabled={!canRoll}
          onClick={handleRollClick}
        >
          {`擲骰 / Roll (剩餘 ${rollsRemaining} 次)`}
        </button>

        {!isVsAi && (
          <button
            type="button"
            className="btn btn--secondary"
            disabled={!canUndo}
            title={undoTooltip}
            onClick={handleUndoClick}
          >
            撤回上步填格 / Undo
          </button>
        )}

        {isVsAi && (
          <span className="vs-ai-undo-note" title={undoTooltip}>
            對戰模式不支援撤回 / Undo disabled
          </span>
        )}
      </div>

      <p className="dice-hint" aria-live="polite">
        {rollHint}
      </p>

      <p className="shortcut-legend">
        {isVsAi ? (
          <>
            快捷鍵：<kbd>Space</kbd> 擲骰 · <kbd>1</kbd>–<kbd>5</kbd> 鎖定骰子（AI 回合與撤回鍵已停用）
          </>
        ) : (
          <>
            快捷鍵：<kbd>Space</kbd> 擲骰 · <kbd>1</kbd>–<kbd>5</kbd> 鎖定骰子 ·{' '}
            <kbd>Z</kbd> / <kbd>Ctrl+Z</kbd> 撤回
          </>
        )}
      </p>
    </section>
  );
}
