import {
  useCallback,
  useEffect,
  useState,
  type MouseEvent,
} from 'react';
import { CATEGORY_META } from './components/categoryMeta';
import { CoachPanel } from './components/CoachPanel';
import { ConfirmModal } from './components/ConfirmModal';
import { DiceTray } from './components/DiceTray';
import { GameOverBanner } from './components/GameOverBanner';
import { HistoryDrawer } from './components/HistoryDrawer';
import { ReviewBanner } from './components/ReviewBanner';
import { ScorecardTable } from './components/ScorecardTable';
import {
  canUndoScore,
  createInitialGameState,
  gameReducer,
} from './engine/gameReducer';
import { getTotalScore, scorecardToBitmask } from './engine/scoring';
import {
  evaluateChosenReroll,
  evaluateChosenScore,
  type ActionEvaluation,
} from './engine/solver/dp';
import { PRECOMPUTED_EV_TABLE } from './engine/solver/evTable';
import type {
  CategoryId,
  DiceLocks,
  DieIndex,
  DieValue,
  GameState,
} from './engine/types';
import { useGameKeyboardShortcuts } from './hooks/useGameKeyboardShortcuts';
import {
  loadCoachPrefs,
  saveCoachPrefs,
  type CoachPrefs,
} from './storage/coachPrefs';
import {
  loadCurrentGame,
  loadHistory,
  recordCompletedGame,
  removeCompletedGame,
  saveCurrentGame,
  type GameHistory,
} from './storage/persistence';

interface InitialSession {
  readonly state: GameState;
  readonly history: GameHistory;
}

function initSession(): InitialSession {
  const state = loadCurrentGame() ?? createInitialGameState();
  let history = loadHistory();

  if (
    state.phase === 'GAME_OVER' &&
    !history.entries.some((entry) => entry.gameId === state.gameId)
  ) {
    history = recordCompletedGame(state);
  }

  return { state, history };
}

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function App() {
  const [initialSession] = useState<InitialSession>(initSession);
  const [state, setState] = useState<GameState>(initialSession.state);
  const [history, setHistory] = useState<GameHistory>(initialSession.history);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [pendingZeroCategory, setPendingZeroCategory] =
    useState<CategoryId | null>(null);
  const [isNewGameConfirmOpen, setIsNewGameConfirmOpen] =
    useState<boolean>(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [coachPrefs, setCoachPrefs] = useState<CoachPrefs>(loadCoachPrefs);
  const [peekExpanded, setPeekExpanded] = useState<boolean>(false);
  const [lastReview, setLastReview] = useState<ActionEvaluation | null>(null);
  const [suggestedLocks, setSuggestedLocks] = useState<DiceLocks | null>(null);

  useEffect(() => {
    saveCurrentGame(state);
  }, [state]);

  const handleRoll = useCallback(() => {
    const nextState = gameReducer(state, { type: 'ROLL_DICE' });
    if (nextState === state) {
      return;
    }

    setSuggestedLocks(null);
    if (state.phase === 'IN_TURN' && coachPrefs.reviewEnabled) {
      const keepValues: DieValue[] = [];
      const indices: readonly DieIndex[] = [0, 1, 2, 3, 4];
      for (const idx of indices) {
        if (state.locked[idx]) {
          keepValues.push(state.dice[idx]);
        }
      }
      const mask = scorecardToBitmask(state.scores);
      const evaluation = evaluateChosenReroll(
        mask,
        state.dice,
        state.rollsUsed,
        keepValues,
        PRECOMPUTED_EV_TABLE,
      );
      setLastReview(evaluation);
    } else {
      setLastReview(null);
    }

    setState(nextState);
  }, [state, coachPrefs.reviewEnabled]);

  const handleToggleLock = useCallback((index: DieIndex) => {
    setState((prev) => gameReducer(prev, { type: 'TOGGLE_LOCK', index }));
  }, []);

  const handleCommitScore = useCallback(
    (category: CategoryId) => {
      const nextState = gameReducer(state, { type: 'COMMIT_SCORE', category });
      if (nextState === state) {
        return;
      }

      setSuggestedLocks(null);
      if (state.phase === 'IN_TURN' && coachPrefs.reviewEnabled) {
        const mask = scorecardToBitmask(state.scores);
        const evaluation = evaluateChosenScore(
          mask,
          state.dice,
          state.rollsUsed,
          category,
          PRECOMPUTED_EV_TABLE,
        );
        setLastReview(evaluation);
      } else {
        setLastReview(null);
      }

      if (nextState.phase === 'GAME_OVER') {
        const prevBest = loadHistory().bestScore;
        const finalScore = getTotalScore(nextState.scores);
        const nextHistory = recordCompletedGame(nextState);
        setIsNewBest(prevBest === null || finalScore > prevBest);
        setHistory(nextHistory);
      }

      setState(nextState);
    },
    [state, coachPrefs.reviewEnabled],
  );

  const handleUndo = useCallback(() => {
    const nextState = gameReducer(state, { type: 'UNDO_SCORE' });
    if (nextState === state) {
      return;
    }

    setLastReview(null);
    setSuggestedLocks(null);

    if (state.phase === 'GAME_OVER') {
      const nextHistory = removeCompletedGame(state.gameId);
      setHistory(nextHistory);
      setIsNewBest(false);
    }

    setState(nextState);
  }, [state]);

  const startNewGame = useCallback(() => {
    setPendingZeroCategory(null);
    setIsNewGameConfirmOpen(false);
    setIsNewBest(false);
    setLastReview(null);
    setSuggestedLocks(null);
    setState((prev) => gameReducer(prev, { type: 'NEW_GAME' }));
  }, []);

  const handleTogglePeekExpanded = useCallback(() => {
    const nextExpanded = !peekExpanded;
    if (!nextExpanded) {
      setSuggestedLocks(null);
    }
    setPeekExpanded(nextExpanded);
  }, [peekExpanded]);

  const handleToggleReviewEnabled = useCallback(() => {
    const next: CoachPrefs = {
      version: 1,
      reviewEnabled: !coachPrefs.reviewEnabled,
    };
    saveCoachPrefs(next);
    if (!next.reviewEnabled) {
      setLastReview(null);
    }
    setCoachPrefs(next);
  }, [coachPrefs]);

  const hasGameProgress =
    state.phase !== 'GAME_OVER' &&
    (state.turn > 1 || state.rollsUsed > 0 || state.undoSnapshot !== null);

  const handleNewGameClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      blurOnPointerClick(event);
      if (hasGameProgress) {
        setIsNewGameConfirmOpen(true);
        return;
      }
      startNewGame();
    },
    [hasGameProgress, startNewGame],
  );

  const handleHistoryToggle = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      blurOnPointerClick(event);
      setIsHistoryOpen((prev) => !prev);
    },
    [],
  );

  const handleCloseHistory = useCallback(() => {
    setIsHistoryOpen(false);
  }, []);

  const handleRequestZeroConfirm = useCallback((category: CategoryId) => {
    setPendingZeroCategory(category);
  }, []);

  const handleCancelZero = useCallback(() => {
    setPendingZeroCategory(null);
  }, []);

  const handleConfirmZero = useCallback(() => {
    const category = pendingZeroCategory;
    if (category === null) {
      return;
    }
    setPendingZeroCategory(null);
    handleCommitScore(category);
  }, [pendingZeroCategory, handleCommitScore]);

  const handleCancelNewGame = useCallback(() => {
    setIsNewGameConfirmOpen(false);
  }, []);

  const isAnyModalOpen =
    pendingZeroCategory !== null || isNewGameConfirmOpen || isHistoryOpen;

  useGameKeyboardShortcuts({
    state,
    onRoll: handleRoll,
    onToggleLock: handleToggleLock,
    onUndo: handleUndo,
    isDisabled: isAnyModalOpen,
  });

  const turnLabel =
    state.phase === 'GAME_OVER'
      ? '回合 12 / 12 · 已結束'
      : `回合 ${state.turn} / 12`;

  const zeroMeta =
    pendingZeroCategory !== null ? CATEGORY_META[pendingZeroCategory] : null;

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
              {history.bestScore === null ? '—' : history.bestScore}
            </strong>
          </span>

          <button
            type="button"
            className="btn btn--header"
            aria-expanded={isHistoryOpen}
            aria-haspopup="dialog"
            onClick={handleHistoryToggle}
          >
            歷史紀錄 / History
          </button>

          <button
            type="button"
            className="btn btn--header"
            onClick={handleNewGameClick}
          >
            新局 / New Game
          </button>
        </div>
      </header>

      {state.phase === 'GAME_OVER' && (
        <GameOverBanner
          totalScore={getTotalScore(state.scores)}
          isNewBest={isNewBest}
          canUndo={canUndoScore(state)}
          onUndoLastScore={handleUndo}
          onPlayAgain={startNewGame}
        />
      )}

      <DiceTray
        state={state}
        suggestedLocks={
          peekExpanded && state.phase === 'IN_TURN' ? suggestedLocks : null
        }
        onRoll={handleRoll}
        onToggleLock={handleToggleLock}
        onUndo={handleUndo}
      />

      <ReviewBanner
        evaluation={lastReview}
        isEnabled={coachPrefs.reviewEnabled}
      />

      <CoachPanel
        state={state}
        isExpanded={peekExpanded}
        reviewEnabled={coachPrefs.reviewEnabled}
        onToggleExpanded={handleTogglePeekExpanded}
        onToggleReviewEnabled={handleToggleReviewEnabled}
        onSuggestLocks={setSuggestedLocks}
      />

      <ScorecardTable
        state={state}
        onCommitCategory={handleCommitScore}
        onRequestZeroConfirm={handleRequestZeroConfirm}
      />

      <ConfirmModal
        isOpen={zeroMeta !== null}
        title="確認填入 0 分 / Confirm 0 Points"
        message={
          zeroMeta !== null
            ? `確定將「${zeroMeta.zhLabel} / ${zeroMeta.enLabel}」填入 0 分？ / Confirm 0 points for ${zeroMeta.enLabel}?`
            : ''
        }
        confirmLabel="確認填 0 / Confirm"
        cancelLabel="取消 / Cancel"
        onConfirm={handleConfirmZero}
        onCancel={handleCancelZero}
      />

      <ConfirmModal
        isOpen={isNewGameConfirmOpen}
        title="開始新局 / Start New Game"
        message="目前對局尚有進度，確定要放棄並開始新的一局嗎？ / Current game is in progress. Discard it and start a new game?"
        confirmLabel="確定開新局 / New Game"
        cancelLabel="取消 / Cancel"
        onConfirm={startNewGame}
        onCancel={handleCancelNewGame}
      />

      <HistoryDrawer
        isOpen={isHistoryOpen}
        history={history}
        onClose={handleCloseHistory}
      />
    </main>
  );
}
