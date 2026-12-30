import type { MouseEvent } from 'react';
import type { MatchState } from '../engine/matchReducer';
import { getAllCategoryPreviews, getTotalScore } from '../engine/scoring';
import { CATEGORY_ORDER, type CategoryId } from '../engine/types';
import { CATEGORY_META } from './categoryMeta';

export interface MatchScorecardTableProps {
  state: MatchState;
  onCommitCategory: (category: CategoryId) => void;
  onRequestZeroConfirm: (category: CategoryId) => void;
}

const MAX_TOTAL_SCORE = 315;

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function MatchScorecardTable({
  state,
  onCommitCategory,
  onRequestZeroConfirm,
}: MatchScorecardTableProps) {
  const isPlayerInteractive =
    state.activeActor === 'PLAYER' && state.phase === 'IN_TURN';
  const previews = isPlayerInteractive
    ? getAllCategoryPreviews(state.dice, state.playerScores)
    : null;

  const playerTotal = getTotalScore(state.playerScores);
  const aiTotal = getTotalScore(state.aiScores);
  const diff = playerTotal - aiTotal;

  const lastAiScoredCategory: CategoryId | null =
    state.lastAiStep?.type === 'SCORE' ? state.lastAiStep.category : null;

  let leadText: string;
  let leadClass = 'match-lead-badge';
  if (diff > 0) {
    leadText = `你領先 +${diff}`;
    leadClass += ' match-lead-badge--player';
  } else if (diff < 0) {
    leadText = `AI 領先 +${Math.abs(diff)}`;
    leadClass += ' match-lead-badge--ai';
  } else {
    leadText = '平手 / Tied';
    leadClass += ' match-lead-badge--tie';
  }

  const handleCategoryClick = (
    event: MouseEvent<HTMLButtonElement>,
    category: CategoryId,
    projectedScore: number,
  ) => {
    blurOnPointerClick(event);
    if (projectedScore === 0) {
      onRequestZeroConfirm(category);
      return;
    }
    onCommitCategory(category);
  };

  return (
    <section
      className="scorecard-section"
      aria-label="雙欄計分表 / Vs. AI Scorecard"
    >
      <div className="scorecard-header">
        <div className="match-scorecard-heading">
          <h2 className="section-title scorecard-title">
            雙欄計分表 / Scorecard
          </h2>
          <span className={leadClass}>{leadText}</span>
        </div>
        <span className="scorecard-subtitle">
          {isPlayerInteractive
            ? '點擊「你」的未填格即可計分（0 分將二次確認）'
            : state.phase === 'MATCH_OVER'
              ? '12 回合對戰已完賽'
              : state.activeActor === 'AI'
                ? 'AI 回合進行中，請稍候⋯'
                : '請先擲骰以檢視即時預覽'}
        </span>
      </div>

      <div className="scorecard-table-wrap">
        <table className="scorecard-table match-scorecard-table">
          <thead>
            <tr>
              <th scope="col" className="col-category">
                項目 / Category
              </th>
              <th scope="col" className="col-condition">
                條件 / Rule
              </th>
              <th scope="col" className="col-match-score">
                你 / You
              </th>
              <th scope="col" className="col-match-score">
                AI
              </th>
            </tr>
          </thead>
          <tbody>
            {CATEGORY_ORDER.map((category) => {
              const meta = CATEGORY_META[category];
              const playerCommitted = state.playerScores[category];
              const aiCommitted = state.aiScores[category];
              const preview = previews !== null ? previews[category] : null;
              const isPlayerCommitted = playerCommitted !== null;
              const isPreviewing = !isPlayerCommitted && preview !== null;
              const isZeroPreview = isPreviewing && preview === 0;
              const isAiLastScored =
                aiCommitted !== null && lastAiScoredCategory === category;

              const rowClassNames = ['score-row'];
              if (isZeroPreview) {
                rowClassNames.push('score-row--preview-zero');
              } else if (isPreviewing) {
                rowClassNames.push('score-row--preview');
              }

              return (
                <tr key={category} className={rowClassNames.join(' ')}>
                  <th scope="row" className="cell-category">
                    <span className="cat-zh">{meta.zhLabel}</span>
                    <span className="cat-sep" aria-hidden="true">
                      {' / '}
                    </span>
                    <span className="cat-en">{meta.enLabel}</span>
                  </th>
                  <td className="cell-condition">{meta.hint}</td>

                  <td className="cell-match-score">
                    {isPlayerCommitted ? (
                      <span
                        className={
                          playerCommitted === 0
                            ? 'score-committed score-committed--zero'
                            : 'score-committed'
                        }
                        aria-label={`你 ${meta.zhLabel} 已填 ${playerCommitted} 分`}
                      >
                        <span className="score-committed-value">
                          {playerCommitted}
                        </span>
                      </span>
                    ) : isPreviewing ? (
                      <button
                        type="button"
                        className={
                          isZeroPreview
                            ? 'score-btn score-btn--preview-zero'
                            : 'score-btn score-btn--preview'
                        }
                        aria-label={
                          isZeroPreview
                            ? `將 ${meta.zhLabel} / ${meta.enLabel} 填入 0 分（需要確認）`
                            : `將 ${meta.zhLabel} / ${meta.enLabel} 填入 ${preview} 分`
                        }
                        onClick={(event) =>
                          handleCategoryClick(event, category, preview)
                        }
                      >
                        <span className="score-btn-value">{preview}</span>
                        <span className="score-btn-tag" aria-hidden="true">
                          {isZeroPreview ? '填 0' : '計分'}
                        </span>
                      </button>
                    ) : (
                      <span className="score-empty" aria-label="你尚未填寫">
                        —
                      </span>
                    )}
                  </td>

                  <td
                    className={
                      isAiLastScored
                        ? 'cell-match-score cell-ai-last-scored'
                        : 'cell-match-score'
                    }
                  >
                    {aiCommitted !== null ? (
                      <span
                        className={
                          aiCommitted === 0
                            ? 'score-committed score-committed--zero'
                            : 'score-committed'
                        }
                        aria-label={`AI ${meta.zhLabel} 已填 ${aiCommitted} 分${isAiLastScored ? '（最新）' : ''}`}
                      >
                        <span className="score-committed-value">
                          {aiCommitted}
                        </span>
                        {isAiLastScored && (
                          <span className="ai-last-tag" aria-hidden="true">
                            NEW
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="score-empty" aria-label="AI 尚未填寫">
                        —
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="score-total-row">
              <th scope="row" colSpan={2} className="cell-total-label">
                總分 / Total
                <span className="total-max">（理論上限 {MAX_TOTAL_SCORE}）</span>
              </th>
              <td className="cell-total-value cell-match-total">
                <span className="total-score-num">{playerTotal}</span>
              </td>
              <td className="cell-total-value cell-match-total">
                <span className="total-score-num">{aiTotal}</span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
