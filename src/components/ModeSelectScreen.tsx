import type { MouseEvent } from 'react';
import type { MatchHistoryStats } from '../storage/aiMatchStorage';

export interface ModeSelectScreenProps {
  readonly hasSoloProgress: boolean;
  readonly soloTurn: number;
  readonly bestScore: number | null;
  readonly hasMatchProgress: boolean;
  readonly matchRound: number;
  readonly aiStats: MatchHistoryStats;
  readonly onSelectSolo: (event: MouseEvent<HTMLButtonElement>) => void;
  readonly onSelectVsAi: (event: MouseEvent<HTMLButtonElement>) => void;
}

export function ModeSelectScreen({
  hasSoloProgress,
  soloTurn,
  bestScore,
  hasMatchProgress,
  matchRound,
  aiStats,
  onSelectSolo,
  onSelectVsAi,
}: ModeSelectScreenProps) {
  const totalMatches = aiStats.wins + aiStats.losses + aiStats.draws;

  const soloBadgeText = hasSoloProgress
    ? `進行中 · 回合 ${soloTurn} / 12`
    : bestScore !== null
      ? `個人最佳：${bestScore} 分`
      : '開始新局 / Start';

  const aiBadgeText = hasMatchProgress
    ? `對戰中 · 回合 ${matchRound} / 12`
    : totalMatches > 0
      ? `累計戰績 ${aiStats.wins}-${aiStats.losses}-${aiStats.draws}`
      : '開始對戰 / Start';

  return (
    <main className="app mode-select">
      <header className="mode-select-hero">
        <h1 className="mode-select-title">追擊者 / Chaser</h1>
        <p className="mode-select-subtitle">
          12 回合策略骰子遊戲 · 精確期望值教練 × 雙難度 AI
        </p>
      </header>

      <section
        className="mode-cards"
        aria-label="選擇遊戲模式 / Select Game Mode"
      >
        <button
          type="button"
          className="mode-card"
          onClick={onSelectSolo}
        >
          <div className="mode-card-header">
            <span className="mode-card-title">單人挑戰 / Solo Mode</span>
            <span
              className={
                hasSoloProgress
                  ? 'mode-card-badge mode-card-badge--resume'
                  : 'mode-card-badge'
              }
            >
              {soloBadgeText}
            </span>
          </div>
          <p className="mode-card-desc">
            12 回合衝刺高分（上限 315），支援單步撤回與策略教練。
          </p>
        </button>

        <button
          type="button"
          className="mode-card"
          onClick={onSelectVsAi}
        >
          <div className="mode-card-header">
            <span className="mode-card-title">對戰 AI / Vs. AI Mode</span>
            <span
              className={
                hasMatchProgress
                  ? 'mode-card-badge mode-card-badge--resume'
                  : 'mode-card-badge'
              }
            >
              {aiBadgeText}
            </span>
          </div>
          <p className="mode-card-desc">
            隨機先手 12 回合輪流對決（標準均分 ~145／大師精確 DP ~175）。
          </p>
        </button>
      </section>

      <details className="quick-rules">
        <summary className="quick-rules-summary">
          快速規則 / Quick Rules
        </summary>
        <ul className="quick-rules-list">
          <li>12 回合、每回合最多擲 3 次、每次可自選鎖定骰子。</li>
          <li>
            關鍵規則提醒（與 Yahtzee 不同）：<strong>無上區獎勵</strong>、
            <strong>無三條</strong>。
          </li>
          <li>
            <strong>全選 / Choice</strong> 需<strong>至少兩對</strong>才能計分。
          </li>
          <li>
            <strong>順子 / Straight (1-2-3-4-5)</strong> 得 <strong>40 分</strong>
            、<strong>偶順 / Even Straight (2-3-4-5-6)</strong> 得{' '}
            <strong>30 分</strong>、<strong>五同花 / Chase off</strong> 得{' '}
            <strong>50 分</strong>。
          </li>
        </ul>
      </details>
    </main>
  );
}
