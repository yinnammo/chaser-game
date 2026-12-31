import { useEffect, type MouseEvent } from 'react';
import {
  BEAN_CATEGORIES,
  CATEGORY_META,
  SPECIAL_CATEGORIES,
} from './categoryMeta';

export interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function RulesModal({ isOpen, onClose }: RulesModalProps) {
  useEffect(() => {
    if (!isOpen) {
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
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="tavern-modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="tavern-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="tavern-modal-header">
          <h2 id="rules-modal-title" className="tavern-modal-title">
            Scoring Rules
          </h2>
          <button
            type="button"
            className="tavern-modal-close"
            aria-label="Close rules"
            onClick={(event) => {
              blurOnPointerClick(event);
              onClose();
            }}
          >
            ×
          </button>
        </div>

        <div className="tavern-modal-body">
          <div className="rules-callout">
            <strong>Key Chaser Differences</strong>
            <ul>
              <li>12 rounds, up to 3 rolls per turn. Max score: 315.</li>
              <li>No upper bonus and no 3-of-a-kind category.</li>
              <li>
                <strong>Choice</strong> requires at least <strong>2 pairs</strong> (sum of all 5).
              </li>
              <li>
                <strong>Straight</strong> (1–5) = 40 pts;{' '}
                <strong>Even Str.</strong> (2–6) = 30 pts.
              </li>
            </ul>
          </div>

          <div className="rules-group">
            <h3 className="rules-group-title">Specials</h3>
            <ul className="rules-list">
              {SPECIAL_CATEGORIES.map((id) => {
                const meta = CATEGORY_META[id];
                return (
                  <li key={id} className="rules-list-item">
                    <span className="rules-cat-name">{meta.label}</span>
                    <span className="rules-cat-desc">{meta.ruleSummary}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rules-group">
            <h3 className="rules-group-title">Beans</h3>
            <ul className="rules-list">
              {BEAN_CATEGORIES.map((id) => {
                const meta = CATEGORY_META[id];
                return (
                  <li key={id} className="rules-list-item">
                    <span className="rules-cat-name">{meta.label}</span>
                    <span className="rules-cat-desc">{meta.ruleSummary}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
