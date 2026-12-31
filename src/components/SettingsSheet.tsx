import { useEffect, type MouseEvent } from 'react';
import type { AiDifficulty } from '../engine/matchReducer';
import { useI18n } from '../i18n/useI18n';
import type { AiSpeed } from '../storage/aiMatchStorage';

export interface SettingsSheetProps {
  isOpen: boolean;
  mode: 'solo' | 'vs-ai';
  aiDifficulty: AiDifficulty;
  aiSpeed: AiSpeed;
  onClose: () => void;
  onSelectMode: (
    event: MouseEvent<HTMLButtonElement>,
    nextMode: 'solo' | 'vs-ai',
  ) => void;
  onSelectDifficulty: (difficulty: AiDifficulty) => void;
  onToggleSpeed: () => void;
  onNewGame: (event: MouseEvent<HTMLButtonElement>) => void;
}

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function SettingsSheet({
  isOpen,
  mode,
  aiDifficulty,
  aiSpeed,
  onClose,
  onSelectMode,
  onSelectDifficulty,
  onToggleSpeed,
  onNewGame,
}: SettingsSheetProps) {
  const { locale, t, setLocale } = useI18n();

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
        className="tavern-modal tavern-modal--compact"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="tavern-modal-header">
          <h2 id="settings-modal-title" className="tavern-modal-title">
            {t.settings.title}
          </h2>
          <button
            type="button"
            className="tavern-modal-close"
            aria-label={t.settings.closeAria}
            onClick={(event) => {
              blurOnPointerClick(event);
              onClose();
            }}
          >
            ×
          </button>
        </div>

        <div className="tavern-modal-body settings-body">
          <div className="settings-row">
            <span className="settings-label">{t.settings.mode}</span>
            <div className="tavern-segmented" role="group" aria-label={t.settings.mode}>
              <button
                type="button"
                className={
                  mode === 'solo'
                    ? 'tavern-seg-btn tavern-seg-btn--active'
                    : 'tavern-seg-btn'
                }
                aria-pressed={mode === 'solo'}
                onClick={(event) => {
                  blurOnPointerClick(event);
                  onClose();
                  onSelectMode(event, 'solo');
                }}
              >
                {t.settings.solo}
              </button>
              <button
                type="button"
                className={
                  mode === 'vs-ai'
                    ? 'tavern-seg-btn tavern-seg-btn--active'
                    : 'tavern-seg-btn'
                }
                aria-pressed={mode === 'vs-ai'}
                onClick={(event) => {
                  blurOnPointerClick(event);
                  onClose();
                  onSelectMode(event, 'vs-ai');
                }}
              >
                {t.settings.vsAi}
              </button>
            </div>
          </div>

          <div className="settings-row">
            <span className="settings-label">{t.settings.language}</span>
            <div
              className="tavern-segmented"
              role="group"
              aria-label={t.settings.language}
            >
              <button
                type="button"
                className={
                  locale === 'zh-TW'
                    ? 'tavern-seg-btn tavern-seg-btn--active'
                    : 'tavern-seg-btn'
                }
                aria-pressed={locale === 'zh-TW'}
                onClick={(event) => {
                  blurOnPointerClick(event);
                  setLocale('zh-TW');
                }}
              >
                繁體中文
              </button>
              <button
                type="button"
                className={
                  locale === 'en'
                    ? 'tavern-seg-btn tavern-seg-btn--active'
                    : 'tavern-seg-btn'
                }
                aria-pressed={locale === 'en'}
                onClick={(event) => {
                  blurOnPointerClick(event);
                  setLocale('en');
                }}
              >
                English
              </button>
            </div>
          </div>

          {mode === 'vs-ai' && (
            <>
              <div className="settings-row">
                <span className="settings-label">{t.settings.aiDifficulty}</span>
                <div
                  className="tavern-segmented"
                  role="group"
                  aria-label={t.settings.aiDifficulty}
                >
                  <button
                    type="button"
                    className={
                      aiDifficulty === 'standard'
                        ? 'tavern-seg-btn tavern-seg-btn--active'
                        : 'tavern-seg-btn'
                    }
                    aria-pressed={aiDifficulty === 'standard'}
                    onClick={(event) => {
                      blurOnPointerClick(event);
                      onClose();
                      onSelectDifficulty('standard');
                    }}
                  >
                    {t.settings.standard}
                  </button>
                  <button
                    type="button"
                    className={
                      aiDifficulty === 'master'
                        ? 'tavern-seg-btn tavern-seg-btn--active'
                        : 'tavern-seg-btn'
                    }
                    aria-pressed={aiDifficulty === 'master'}
                    onClick={(event) => {
                      blurOnPointerClick(event);
                      onClose();
                      onSelectDifficulty('master');
                    }}
                  >
                    {t.settings.master}
                  </button>
                </div>
              </div>

              <div className="settings-row">
                <span className="settings-label">{t.settings.aiSpeed}</span>
                <button
                  type="button"
                  className="tavern-sheet-btn"
                  onClick={(event) => {
                    blurOnPointerClick(event);
                    onToggleSpeed();
                  }}
                >
                  {aiSpeed === 'fast'
                    ? t.settings.speedFast
                    : t.settings.speedNormal}
                </button>
              </div>
            </>
          )}

          <div className="settings-divider" />

          <button
            type="button"
            className="tavern-sheet-btn tavern-sheet-btn--danger"
            onClick={(event) => {
              blurOnPointerClick(event);
              onClose();
              onNewGame(event);
            }}
          >
            {mode === 'vs-ai' ? t.settings.newMatch : t.settings.newGame}
          </button>
        </div>
      </div>
    </div>
  );
}
