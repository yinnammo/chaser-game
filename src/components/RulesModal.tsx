import { useEffect, type MouseEvent } from 'react';
import { useI18n } from '../i18n/useI18n';
import { BEAN_CATEGORIES, SPECIAL_CATEGORIES } from './categoryMeta';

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
  const { t } = useI18n();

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
            {t.rulesModal.title}
          </h2>
          <button
            type="button"
            className="tavern-modal-close"
            aria-label={t.rulesModal.closeAria}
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
            <strong>{t.rulesModal.calloutTitle}</strong>
            <ul>
              <li>{t.rulesModal.bullet1}</li>
              <li>{t.rulesModal.bullet2}</li>
              <li>{t.rulesModal.bullet3}</li>
              <li>{t.rulesModal.bullet4}</li>
            </ul>
          </div>

          <div className="rules-group">
            <h3 className="rules-group-title">{t.rulesModal.specials}</h3>
            <ul className="rules-list">
              {SPECIAL_CATEGORIES.map((id) => {
                const meta = t.categories[id];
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
            <h3 className="rules-group-title">{t.rulesModal.beans}</h3>
            <ul className="rules-list">
              {BEAN_CATEGORIES.map((id) => {
                const meta = t.categories[id];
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
