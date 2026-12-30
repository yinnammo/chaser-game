import type { MouseEvent } from 'react';
import type {
  AiDifficulty,
  AiStepRecord,
  MatchState,
} from '../engine/matchReducer';
import type { AiSpeed } from '../storage/aiMatchStorage';
import { CATEGORY_META } from './categoryMeta';

export interface MatchControlsBarProps {
  state: MatchState;
  speed: AiSpeed;
  onSelectDifficulty: (difficulty: AiDifficulty) => void;
  onToggleSpeed: () => void;
  onSkipAiTurn: () => void;
}

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

function formatAiStepStatus(
  state: MatchState,
): { zh: string; en: string } {
  const step: AiStepRecord | null = state.lastAiStep;

  if (
    step === null &&
    state.round === 1 &&
    state.firstActor === 'AI' &&
    state.activeActor === 'AI' &&
    state.phase === 'AWAITING_FIRST_ROLL'
  ) {
    return {
      zh: '擲幣決定：AI 先手，準備擲出第一骰⋯',
      en: 'Coin toss: AI goes first, preparing first roll...',
    };
  }

  if (step === null) {
    if (state.firstActor === 'PLAYER' && state.activeActor === 'PLAYER') {
      return {
        zh: '擲幣決定：你先手，請先擲骰開始第 1 回合。',
        en: 'Coin toss: You go first. Roll dice to start Round 1.',
      };
    }
    return {
      zh: '等待 AI 開始回合⋯',
      en: 'Waiting for AI turn...',
    };
  }

  switch (step.type) {
    case 'ROLL':
      return {
        zh: `AI 第 ${step.round} 回合首擲：[${step.dice.join(', ')}]`,
        en: `AI R${step.round} Roll 1: [${step.dice.join(', ')}]`,
      };
    case 'LOCK': {
      const kept = step.keepValues.join(', ');
      return {
        zh: `AI 鎖定 [${kept}] 準備重擲`,
        en: `AI locks [${kept}] to reroll`,
      };
    }
    case 'REROLL': {
      if (step.keepValues.length === 0) {
        return {
          zh: `AI 全重擲（第 ${step.rollNumber} 擲）：[${step.dice.join(', ')}]`,
          en: `AI rerolls all 5 (Roll ${step.rollNumber}): [${step.dice.join(', ')}]`,
        };
      }
      return {
        zh: `AI 保留 [${step.keepValues.join(', ')}] 重擲（第 ${step.rollNumber} 擲）：[${step.dice.join(', ')}]`,
        en: `AI keeps [${step.keepValues.join(', ')}] & rerolls (Roll ${step.rollNumber}): [${step.dice.join(', ')}]`,
      };
    }
    case 'SCORE': {
      const meta = CATEGORY_META[step.category];
      return {
        zh: `AI 填入「${meta.zhLabel}」+${step.score} 分`,
        en: `AI scores ${meta.enLabel} (+${step.score} pts)`,
      };
    }
  }
}

export function MatchControlsBar({
  state,
  speed,
  onSelectDifficulty,
  onToggleSpeed,
  onSkipAiTurn,
}: MatchControlsBarProps) {
  const isAiTurn = state.activeActor === 'AI' && state.phase !== 'MATCH_OVER';
  const isMatchOver = state.phase === 'MATCH_OVER';
  const firstLabel = state.firstActor === 'PLAYER' ? '你 / You' : 'AI';
  const status = formatAiStepStatus(state);

  let turnBadgeText: string;
  let turnBadgeClass = 'match-turn-badge';
  if (isMatchOver) {
    turnBadgeText = '對戰結束 / Match Over';
    turnBadgeClass += ' match-turn-badge--over';
  } else if (isAiTurn) {
    turnBadgeText = 'AI 思考中 / AI Turn';
    turnBadgeClass += ' match-turn-badge--ai';
  } else {
    turnBadgeText = '你的回合 / Your Turn';
    turnBadgeClass += ' match-turn-badge--player';
  }

  const handleDifficultyClick = (
    event: MouseEvent<HTMLButtonElement>,
    difficulty: AiDifficulty,
  ) => {
    blurOnPointerClick(event);
    onSelectDifficulty(difficulty);
  };

  const handleSpeedClick = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    onToggleSpeed();
  };

  const handleSkipClick = (event: MouseEvent<HTMLButtonElement>) => {
    blurOnPointerClick(event);
    onSkipAiTurn();
  };

  return (
    <section
      className="match-controls-bar"
      aria-label="對戰控制列 / Match Controls"
    >
      <div className="match-controls-top">
        <div className="match-meta-group">
          <span className="match-round-pill">
            {isMatchOver
              ? '回合 12 / 12 · 完賽'
              : `回合 ${state.round} / 12`}
          </span>
          <span className="match-first-pill">先手：{firstLabel}</span>
          <span className={turnBadgeClass} aria-live="polite">
            {turnBadgeText}
          </span>
        </div>

        <div className="match-actions-group">
          <div
            className="segmented-control"
            role="group"
            aria-label="AI 難度 / AI Difficulty"
          >
            <button
              type="button"
              className={
                state.difficulty === 'standard'
                  ? 'segmented-btn segmented-btn--active'
                  : 'segmented-btn'
              }
              aria-pressed={state.difficulty === 'standard'}
              onClick={(event) => handleDifficultyClick(event, 'standard')}
            >
              標準 / Standard
            </button>
            <button
              type="button"
              className={
                state.difficulty === 'master'
                  ? 'segmented-btn segmented-btn--active'
                  : 'segmented-btn'
              }
              aria-pressed={state.difficulty === 'master'}
              onClick={(event) => handleDifficultyClick(event, 'master')}
            >
              大師 / Master
            </button>
          </div>

          <button
            type="button"
            className="btn btn--coach"
            onClick={handleSpeedClick}
            title="切換 AI 步進播放速度"
          >
            {speed === 'normal' ? '速度：一般 550ms' : '速度：快速 150ms'}
          </button>

          <button
            type="button"
            className="btn btn--secondary match-skip-btn"
            disabled={!isAiTurn}
            onClick={handleSkipClick}
          >
            跳過本回合 / Skip
          </button>
        </div>
      </div>

      <div className="ai-status-strip" role="status" aria-live="polite">
        <span className="ai-status-tag">
          {isAiTurn ? 'AI 行動 / Live' : '上一步 / Last'}
        </span>
        <span className="ai-status-text">
          <span className="ai-status-zh">{status.zh}</span>
          <span className="ai-status-sep" aria-hidden="true">
            {' · '}
          </span>
          <span className="ai-status-en">{status.en}</span>
        </span>
      </div>
    </section>
  );
}
