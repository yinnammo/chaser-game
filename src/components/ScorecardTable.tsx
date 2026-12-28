import type { MouseEvent } from 'react';
import { getAllCategoryPreviews, getTotalScore } from '../engine/scoring';
import {
  CATEGORY_ORDER,
  type CategoryId,
  type GameState,
} from '../engine/types';
import { CATEGORY_META } from './categoryMeta';

export interface ScorecardTableProps {
  state: GameState;
  onCommitCategory: (category: CategoryId) => void;
  onRequestZeroConfirm: (category: CategoryId) => void;
}

const MAX_TOTAL_SCORE = 315;

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function ScorecardTable({
  state,
  onCommitCategory,
  onRequestZeroConfirm,
}: ScorecardTableProps) {
  const isInteractivePhase = state.phase === 'IN_TURN';
  const previews = isInteractivePhase
    ? getAllCategoryPreviews(state.dice, state.scores)
    : null;
  const totalScore = getTotalScore(state.scores);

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
      aria-label="計分表 / Scorecard"
    >
      <div className="scorecard-header">
        <h2 className="section-title scorecard-title">計分表 / Scorecard</h2>
        <span className="scorecard-subtitle">
          {isInteractivePhase
            ? '點擊未填格即可計分（0 分將二次確認）'
            : state.phase === 'GAME_OVER'
              ? '本局已計分完畢'
              : '請先擲骰以檢視即時預覽'}
        </span>
      </div>

      <div className="scorecard-table-wrap">
        <table className="scorecard-table">
          <thead>
            <tr>
              <th scope="col" className="col-category">
                項目 / Category
              </th>
              <th scope="col" className="col-condition">
                條件 / Rule
              </th>
              <th scope="col" className="col-score">
                分數 / Score
              </th>
            </tr>
          </thead>
          <tbody>
            {CATEGORY_ORDER.map((category) => {
              const meta = CATEGORY_META[category];
              const committed = state.scores[category];
              const preview = previews !== null ? previews[category] : null;
              const isCommitted = committed !== null;
              const isPreviewing = !isCommitted && preview !== null;
              const isZeroPreview = isPreviewing && preview === 0;

              const rowClassNames = ['score-row'];
              if (isCommitted) {
                rowClassNames.push('score-row--committed');
              } else if (isZeroPreview) {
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
                  <td className="cell-score">
                    {isCommitted ? (
                      <span
                        className={
                          committed === 0
                            ? 'score-committed score-committed--zero'
                            : 'score-committed'
                        }
                        aria-label={`${meta.zhLabel} 已填 ${committed} 分`}
                      >
                        <span className="score-committed-value">
                          {committed}
                        </span>
                        <span className="score-committed-tag" aria-hidden="true">
                          已填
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
                      <span className="score-empty" aria-label="尚未填寫">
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
              <td className="cell-total-value">
                <span className="total-score-num">{totalScore}</span>
                <span className="total-score-denom"> / {MAX_TOTAL_SCORE}</span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
