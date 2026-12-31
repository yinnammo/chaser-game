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
  const showSuggestedBadge = !isUnrolled && isSuggested && !isLocked;
  const showHeldBadge = !isUnrolled && isLocked;

  const ariaLabel = isUnrolled
    ? `Die ${keyNumber}, not rolled`
    : `Die ${keyNumber}, value ${value}, ${isLocked ? 'held' : 'unlocked'}${showSuggestedBadge ? ', coach suggested keep' : ''}`;

  const classNames = ['tavern-die'];
  if (isUnrolled) {
    classNames.push('tavern-die--unrolled');
  } else if (isLocked) {
    classNames.push('tavern-die--locked');
  } else {
    classNames.push('tavern-die--unlocked');
  }
  if (showSuggestedBadge) {
    classNames.push('tavern-die--suggested');
  }

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail > 0) {
      event.currentTarget.blur();
    }
    onToggle(index);
  };

  return (
    <button
      type="button"
      className={classNames.join(' ')}
      aria-pressed={isLocked}
      aria-label={ariaLabel}
      disabled={!canToggle}
      onClick={handleClick}
    >
      <span className="tavern-die-slot-top" aria-hidden="true">
        {showSuggestedBadge && (
          <span className="tavern-die-keep-badge">KEEP ▼</span>
        )}
      </span>

      <span className="tavern-die-face-wrap">
        <span className="tavern-die-key" aria-hidden="true">
          {keyNumber}
        </span>

        <svg
          className="tavern-die-svg"
          viewBox="0 0 100 100"
          aria-hidden="true"
          focusable="false"
        >
          <rect
            x="3"
            y="3"
            width="94"
            height="94"
            rx="18"
            className="tavern-die-bg"
          />
          {!isUnrolled &&
            pips.map(([cx, cy]) => (
              <circle
                key={`${cx}-${cy}`}
                cx={cx}
                cy={cy}
                r={value === 1 ? '11.5' : '9.5'}
                className={
                  value === 1
                    ? 'tavern-die-pip tavern-die-pip--ace'
                    : 'tavern-die-pip'
                }
              />
            ))}
          {isUnrolled && (
            <text
              x="50"
              y="62"
              textAnchor="middle"
              className="tavern-die-placeholder"
            >
              ?
            </text>
          )}
        </svg>
      </span>

      <span className="tavern-die-slot-bottom" aria-hidden="true">
        {showHeldBadge && (
          <span className="tavern-die-held-badge">HELD</span>
        )}
      </span>
    </button>
  );
}
