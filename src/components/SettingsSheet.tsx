import { useEffect, type MouseEvent } from 'react';
import type { AiDifficulty } from '../engine/matchReducer';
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
            Table Settings
          </h2>
          <button
            type="button"
            className="tavern-modal-close"
            aria-label="Close settings"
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
            <span className="settings-label">Mode</span>
            <div className="tavern-segmented" role="group" aria-label="Game Mode">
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
                Solo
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
                Vs. AI
              </button>
            </div>
          </div>

          {mode === 'vs-ai' && (
            <>
              <div className="settings-row">
                <span className="settings-label">AI Difficulty</span>
                <div
                  className="tavern-segmented"
                  role="group"
                  aria-label="AI Difficulty"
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
                    Standard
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
                    Master
                  </button>
                </div>
              </div>

              <div className="settings-row">
                <span className="settings-label">AI Speed</span>
                <button
                  type="button"
                  className="tavern-sheet-btn"
                  onClick={(event) => {
                    blurOnPointerClick(event);
                    onToggleSpeed();
                  }}
                >
                  {aiSpeed === 'fast' ? 'Fast (150ms)' : 'Normal (550ms)'}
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
            {mode === 'vs-ai' ? 'New Match' : 'New Game'}
          </button>
        </div>
      </div>
    </div>
  );
}
