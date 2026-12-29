import type { MouseEvent } from 'react';
import type { DieIndex, DieValue } from '../engine/types';

export interface DieFaceProps {
  value: DieValue;
  index: DieIndex;
  isLocked: boolean;
  isSuggested?: boolean;
  isUnrolled: boolean;
  canToggle: boolean;
  onToggle: (index: DieIndex) => void;
}

type PipCoord = readonly [number, number];

const PIP_POSITIONS: Record<DieValue, readonly PipCoord[]> = {
  1: [[50, 50]],
  2: [
    [26, 26],
    [74, 74],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [26, 26],
    [74, 26],
    [26, 74],
    [74, 74],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [26, 24],
    [74, 24],
    [26, 50],
    [74, 50],
    [26, 76],
    [74, 76],
  ],
};

export function DieFace({
  value,
  index,
  isLocked,
  isSuggested = false,
  isUnrolled,
  canToggle,
  onToggle,
}: DieFaceProps) {
  const keyNumber = index + 1;
  const pips = PIP_POSITIONS[value];
  const showSuggested = !isUnrolled && isSuggested;

  const ariaLabel = isUnrolled
    ? `骰子 ${keyNumber}，尚未擲出`
    : `骰子 ${keyNumber}，點數 ${value}，${isLocked ? '已鎖定' : '未鎖定'}${showSuggested ? '，建議保留' : ''}`;

  const classNames = ['die-card'];
  if (isUnrolled) {
    classNames.push('die-card--unrolled');
  } else if (isLocked) {
    classNames.push('die-card--locked');
  } else {
    classNames.push('die-card--unlocked');
  }
  if (showSuggested) {
    classNames.push('die-card--suggested');
  }

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail > 0) {
      event.currentTarget.blur();
    }
    onToggle(index);
  };

  const statusText = isUnrolled
    ? '待擲 / IDLE'
    : isLocked
      ? '已鎖定 / LOCKED'
      : '點擊鎖定';

  return (
    <button
      type="button"
      className={classNames.join(' ')}
      aria-pressed={isLocked}
      aria-label={ariaLabel}
      disabled={!canToggle}
      onClick={handleClick}
    >
      <span className="die-keycap" aria-hidden="true">
        {keyNumber}
      </span>

      {showSuggested && (
        <span className="die-suggested-tag" aria-hidden="true">
          建議保留
        </span>
      )}

      <svg
        className="die-svg"
        viewBox="0 0 100 100"
        width="64"
        height="64"
        aria-hidden="true"
        focusable="false"
      >
        <rect
          x="4"
          y="4"
          width="92"
          height="92"
          rx="14"
          className="die-svg-bg"
        />
        {pips.map(([cx, cy]) => (
          <circle
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            r="9.5"
            className="die-svg-pip"
          />
        ))}
      </svg>

      <span className="die-status" aria-hidden="true">
        {statusText}
      </span>
    </button>
  );
}
