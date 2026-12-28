import {
  useCallback,
  useEffect,
  useReducer,
  useState,
  type MouseEvent,
} from 'react';
import { DiceTray } from './components/DiceTray';
import { createInitialGameState, gameReducer } from './engine/gameReducer';
import type { DieIndex, GameAction, GameState } from './engine/types';
import { useGameKeyboardShortcuts } from './hooks/useGameKeyboardShortcuts';
import {
  loadCurrentGame,
  loadHistory,
  saveCurrentGame,
} from './storage/persistence';

function reduceGameState(state: GameState, action: GameAction): GameState {
  return gameReducer(state, action);
}

function initGameState(): GameState {
  return loadCurrentGame() ?? createInitialGameState();
}

export function App() {
  const [state, dispatch] = useReducer(reduceGameState, undefined, initGameState);
  const [bestScore] = useState<number | null>(() => loadHistory().bestScore);

  useEffect(() => {
    saveCurrentGame(state);
  }, [state]);

  const handleRoll = useCallback(() => {
    dispatch({ type: 'ROLL_DICE' });
  }, []);

  const handleToggleLock = useCallback((index: DieIndex) => {
    dispatch({ type: 'TOGGLE_LOCK', index });
  }, []);

  const handleUndo = useCallback(() => {
    dispatch({ type: 'UNDO_SCORE' });
  }, []);

  const handleNewGame = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail > 0) {
      event.currentTarget.blur();
    }
    dispatch({ type: 'NEW_GAME' });
  }, []);

  useGameKeyboardShortcuts({
    state,
    onRoll: handleRoll,
    onToggleLock: handleToggleLock,
    onUndo: handleUndo,
    isDisabled: false,
  });

  const turnLabel =
    state.phase === 'GAME_OVER'
      ? '回合 12 / 12 · 已結束'
      : `回合 ${state.turn} / 12`;

  return (
    <main className="app">
      <header className="app-header">
        <div className="header-brand">
          <h1 className="app-title">追擊者 / Chaser</h1>
          <span className="turn-badge" aria-live="polite">
            {turnLabel}
          </span>
        </div>

        <div className="header-actions">
          <span className="best-badge" title="歷史個人最佳分數">
            <span className="best-label">最佳紀錄 / Best</span>
            <strong className="best-value">
              {bestScore === null ? '—' : bestScore}
            </strong>
          </span>

          <button
            type="button"
            className="btn btn--header"
            disabled
            title="將於 Slice 5 開放"
          >
            歷史紀錄 / History
          </button>

          <button
            type="button"
            className="btn btn--header"
            onClick={handleNewGame}
            title="立即開始新局（Slice 5 將加入確認視窗）"
          >
            新局 / New Game
          </button>
        </div>
      </header>

      <DiceTray
        state={state}
        onRoll={handleRoll}
        onToggleLock={handleToggleLock}
        onUndo={handleUndo}
      />

      <section
        className="scorecard-placeholder"
        aria-label="計分表佔位區 / Scorecard Placeholder"
      >
        <h2 className="placeholder-title">計分表 / Scorecard</h2>
        <p className="placeholder-text">
          12 格雙語計分表、即時預覽與 0 分確認視窗將於 Slice 5 掛載。
        </p>
      </section>
    </main>
  );
}
