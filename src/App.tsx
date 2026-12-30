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
import { MatchControlsBar } from './components/MatchControlsBar';
import { MatchHistoryDrawer } from './components/MatchHistoryDrawer';
import { MatchOverBanner } from './components/MatchOverBanner';
import { MatchScorecardTable } from './components/MatchScorecardTable';
import { ModeSelectScreen } from './components/ModeSelectScreen';
import { ReviewBanner } from './components/ReviewBanner';
import { ScorecardTable } from './components/ScorecardTable';
import {
  canRollDice,
  canToggleLock,
  canUndoScore,
  createInitialGameState,
  gameReducer,
} from './engine/gameReducer';
import {
  canPlayerRollDice,
  canPlayerToggleLock,
  createInitialMatchState,
  matchReducer,
  resolveAiTurnInstant,
  stepAiTurn,
  type AiDifficulty,
  type MatchState,
} from './engine/matchReducer';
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
import { useAiTurnPlayback } from './hooks/useAiTurnPlayback';
import { useGameKeyboardShortcuts } from './hooks/useGameKeyboardShortcuts';
import {
  loadAiHistory,
  loadAiMatch,
  loadAiPrefs,
  recordCompletedMatch,
  saveAiMatch,
  saveAiPrefs,
  type AiPrefs,
  type MatchHistory,
} from './storage/aiMatchStorage';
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

type AppMode = 'select' | 'solo' | 'vs-ai';

interface InitialSession {
  readonly state: GameState;
  readonly history: GameHistory;
  readonly aiPrefs: AiPrefs;
  readonly aiMatch: MatchState;
  readonly aiHistory: MatchHistory;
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

  const aiPrefs = loadAiPrefs();
  const aiMatch =
    loadAiMatch() ?? createInitialMatchState(aiPrefs.preferredDifficulty);
  let aiHistory = loadAiHistory();

  if (
    aiMatch.phase === 'MATCH_OVER' &&
    !aiHistory.entries.some((entry) => entry.matchId === aiMatch.matchId)
  ) {
    aiHistory = recordCompletedMatch(aiMatch);
  }

  return { state, history, aiPrefs, aiMatch, aiHistory };
}

function blurOnPointerClick(event: MouseEvent<HTMLButtonElement>): void {
  if (event.detail > 0) {
    event.currentTarget.blur();
  }
}

export function App() {
  const [initialSession] = useState<InitialSession>(initSession);
  const [mode, setMode] = useState<AppMode>('select');

  // Solo state
  const [state, setState] = useState<GameState>(initialSession.state);
  const [history, setHistory] = useState<GameHistory>(initialSession.history);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);

  // Vs. AI state
  const [aiPrefs, setAiPrefs] = useState<AiPrefs>(initialSession.aiPrefs);
  const [aiMatch, setAiMatch] = useState<MatchState>(initialSession.aiMatch);
  const [aiHistory, setAiHistory] = useState<MatchHistory>(
    initialSession.aiHistory,
  );
  const [pendingDifficulty, setPendingDifficulty] =
    useState<AiDifficulty | null>(null);

  // Shared UI / modal / coach state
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

  useEffect(() => {
    saveAiMatch(aiMatch);
  }, [aiMatch]);

  // Helper called OUTSIDE setState updaters so storage recording is event-driven and pure.
  const commitMatchState = useCallback((nextState: MatchState) => {
    if (nextState.phase === 'MATCH_OVER') {
      const nextHistory = recordCompletedMatch(nextState);
      setAiHistory(nextHistory);
    }
    setAiMatch(nextState);
  }, []);

  // --- Solo Handlers ---
  const handleSoloRoll = useCallback(() => {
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

  const handleSoloToggleLock = useCallback((index: DieIndex) => {
    setState((prev) => gameReducer(prev, { type: 'TOGGLE_LOCK', index }));
  }, []);

  const handleSoloCommitScore = useCallback(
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

  const handleSoloUndo = useCallback(() => {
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

  const startNewSoloGame = useCallback(() => {
    setPendingZeroCategory(null);
    setIsNewGameConfirmOpen(false);
    setIsNewBest(false);
    setLastReview(null);
    setSuggestedLocks(null);
    setState((prev) => gameReducer(prev, { type: 'NEW_GAME' }));
  }, []);

  // --- Vs. AI Handlers ---
  const startNewMatch = useCallback(
    (difficulty: AiDifficulty) => {
      setPendingZeroCategory(null);
      setIsNewGameConfirmOpen(false);
      setPendingDifficulty(null);
      setLastReview(null);
      setSuggestedLocks(null);

      const nextPrefs: AiPrefs = {
        ...aiPrefs,
        preferredDifficulty: difficulty,
      };
      saveAiPrefs(nextPrefs);
      setAiPrefs(nextPrefs);

      const nextMatch = matchReducer(aiMatch, {
        type: 'NEW_MATCH',
        difficulty,
      });
      setAiMatch(nextMatch);
    },
    [aiMatch, aiPrefs],
  );

  const handleMatchRoll = useCallback(() => {
    const nextMatch = matchReducer(aiMatch, { type: 'PLAYER_ROLL_DICE' });
    if (nextMatch === aiMatch) {
      return;
    }

    setSuggestedLocks(null);
    if (
      aiMatch.activeActor === 'PLAYER' &&
      aiMatch.phase === 'IN_TURN' &&
      aiMatch.rollsUsed > 0 &&
      coachPrefs.reviewEnabled
    ) {
      const keepValues: DieValue[] = [];
      const indices: readonly DieIndex[] = [0, 1, 2, 3, 4];
      for (const idx of indices) {
        if (aiMatch.locked[idx]) {
          keepValues.push(aiMatch.dice[idx]);
        }
      }
      const mask = scorecardToBitmask(aiMatch.playerScores);
      const rollsUsed = aiMatch.rollsUsed as 1 | 2 | 3;
      const evaluation = evaluateChosenReroll(
        mask,
        aiMatch.dice,
        rollsUsed,
        keepValues,
        PRECOMPUTED_EV_TABLE,
      );
      setLastReview(evaluation);
    } else {
      setLastReview(null);
    }

    setAiMatch(nextMatch);
  }, [aiMatch, coachPrefs.reviewEnabled]);

  const handleMatchToggleLock = useCallback((index: DieIndex) => {
    setAiMatch((prev) =>
      matchReducer(prev, { type: 'PLAYER_TOGGLE_LOCK', index }),
    );
  }, []);

  const handleMatchCommitScore = useCallback(
    (category: CategoryId) => {
      const nextMatch = matchReducer(aiMatch, {
        type: 'PLAYER_COMMIT_SCORE',
        category,
      });
      if (nextMatch === aiMatch) {
        return;
      }

      setSuggestedLocks(null);
      if (
        aiMatch.activeActor === 'PLAYER' &&
        aiMatch.phase === 'IN_TURN' &&
        aiMatch.rollsUsed > 0 &&
        coachPrefs.reviewEnabled
      ) {
        const mask = scorecardToBitmask(aiMatch.playerScores);
        const rollsUsed = aiMatch.rollsUsed as 1 | 2 | 3;
        const evaluation = evaluateChosenScore(
          mask,
          aiMatch.dice,
          rollsUsed,
          category,
          PRECOMPUTED_EV_TABLE,
        );
        setLastReview(evaluation);
      } else {
        setLastReview(null);
      }

      commitMatchState(nextMatch);
    },
    [aiMatch, coachPrefs.reviewEnabled, commitMatchState],
  );

  // NOTE: Intentionally do NOT clear lastReview during AI steps / skip so players
  // can finish reading their post-commit ΔEV review while watching the AI turn.
  const handleAiStep = useCallback(() => {
    const nextMatch = stepAiTurn(aiMatch, PRECOMPUTED_EV_TABLE);
    if (nextMatch === aiMatch) {
      return;
    }
    commitMatchState(nextMatch);
  }, [aiMatch, commitMatchState]);

  const handleSkipAiTurn = useCallback(() => {
    const nextMatch = resolveAiTurnInstant(aiMatch, PRECOMPUTED_EV_TABLE);
    if (nextMatch === aiMatch) {
      return;
    }
    commitMatchState(nextMatch);
  }, [aiMatch, commitMatchState]);

  const handleToggleAiSpeed = useCallback(() => {
    const nextPrefs: AiPrefs = {
      ...aiPrefs,
      aiSpeed: aiPrefs.aiSpeed === 'normal' ? 'fast' : 'normal',
    };
    saveAiPrefs(nextPrefs);
    setAiPrefs(nextPrefs);
  }, [aiPrefs]);

  const hasSoloProgress =
    state.phase !== 'GAME_OVER' &&
    (state.turn > 1 || state.rollsUsed > 0 || state.undoSnapshot !== null);

  const hasMatchProgress =
    aiMatch.phase !== 'MATCH_OVER' &&
    (aiMatch.round > 1 ||
      aiMatch.rollsUsed > 0 ||
      aiMatch.lastAiStep !== null);

  const handleSelectDifficulty = useCallback(
    (difficulty: AiDifficulty) => {
      if (difficulty === aiMatch.difficulty && aiMatch.phase !== 'MATCH_OVER') {
        return;
      }
      if (hasMatchProgress) {
        setPendingDifficulty(difficulty);
        return;
      }
      startNewMatch(difficulty);
    },
    [aiMatch.difficulty, aiMatch.phase, hasMatchProgress, startNewMatch],
  );

  const handleModeSwitch = useCallback(
    (event: MouseEvent<HTMLButtonElement>, nextMode: AppMode) => {
      blurOnPointerClick(event);
      if (nextMode === mode) {
        return;
      }
      setPeekExpanded(false);
      setLastReview(null);
      setSuggestedLocks(null);
      setPendingZeroCategory(null);
      setIsNewGameConfirmOpen(false);
      setPendingDifficulty(null);
      setIsHistoryOpen(false);
      setMode(nextMode);
    },
    [mode],
  );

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

  const handleNewGameClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      blurOnPointerClick(event);
      if (mode === 'solo') {
        if (hasSoloProgress) {
          setIsNewGameConfirmOpen(true);
          return;
        }
        startNewSoloGame();
        return;
      }

      if (hasMatchProgress) {
        setIsNewGameConfirmOpen(true);
        return;
      }
      startNewMatch(aiMatch.difficulty);
    },
    [
      mode,
      hasSoloProgress,
      hasMatchProgress,
      startNewSoloGame,
      startNewMatch,
      aiMatch.difficulty,
    ],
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
    if (mode === 'solo') {
      handleSoloCommitScore(category);
    } else {
      handleMatchCommitScore(category);
    }
  }, [pendingZeroCategory, mode, handleSoloCommitScore, handleMatchCommitScore]);

  const handleCancelNewGame = useCallback(() => {
    setIsNewGameConfirmOpen(false);
  }, []);

  const handleConfirmNewGame = useCallback(() => {
    if (mode === 'solo') {
      startNewSoloGame();
    } else {
      startNewMatch(aiMatch.difficulty);
    }
  }, [mode, startNewSoloGame, startNewMatch, aiMatch.difficulty]);

  const handleCancelDifficulty = useCallback(() => {
    setPendingDifficulty(null);
  }, []);

  const handleConfirmDifficulty = useCallback(() => {
    if (pendingDifficulty === null) {
      return;
    }
    startNewMatch(pendingDifficulty);
  }, [pendingDifficulty, startNewMatch]);

  const isAnyModalOpen =
    pendingZeroCategory !== null ||
    isNewGameConfirmOpen ||
    pendingDifficulty !== null ||
    isHistoryOpen;

  const isVsAi = mode === 'vs-ai';
  const isAiTurn =
    isVsAi && aiMatch.activeActor === 'AI' && aiMatch.phase !== 'MATCH_OVER';

  useAiTurnPlayback({
    state: aiMatch,
    enabled: isVsAi && !isAnyModalOpen,
    speed: aiPrefs.aiSpeed,
    onStep: handleAiStep,
  });

  const activeCanRoll = isVsAi ? canPlayerRollDice(aiMatch) : canRollDice(state);
  const activeCanToggle = isVsAi
    ? canPlayerToggleLock(aiMatch)
    : canToggleLock(state);
  const activeCanUndo = isVsAi ? false : canUndoScore(state);

  useGameKeyboardShortcuts({
    canRoll: activeCanRoll,
    canToggleLock: activeCanToggle,
    canUndo: activeCanUndo,
    onRoll: isVsAi ? handleMatchRoll : handleSoloRoll,
    onToggleLock: isVsAi ? handleMatchToggleLock : handleSoloToggleLock,
    onUndo: handleSoloUndo,
    isDisabled: mode === 'select' || isAnyModalOpen,
  });

  if (mode === 'select') {
    return (
      <ModeSelectScreen
        hasSoloProgress={hasSoloProgress}
        soloTurn={state.turn}
        bestScore={history.bestScore}
        hasMatchProgress={hasMatchProgress}
        matchRound={aiMatch.round}
        aiStats={aiHistory.stats}
        onSelectSolo={(event) => handleModeSwitch(event, 'solo')}
        onSelectVsAi={(event) => handleModeSwitch(event, 'vs-ai')}
      />
    );
  }

  const turnLabel = isVsAi
    ? aiMatch.phase === 'MATCH_OVER'
      ? '回合 12 / 12 · 已結束'
      : `回合 ${aiMatch.round} / 12`
    : state.phase === 'GAME_OVER'
      ? '回合 12 / 12 · 已結束'
      : `回合 ${state.turn} / 12`;

  const zeroMeta =
    pendingZeroCategory !== null ? CATEGORY_META[pendingZeroCategory] : null;

  const coachPhase: 'AWAITING_FIRST_ROLL' | 'IN_TURN' | 'GAME_OVER' = isVsAi
    ? aiMatch.phase === 'MATCH_OVER'
      ? 'GAME_OVER'
      : aiMatch.phase
    : state.phase;

  const pendingDifficultyLabel =
    pendingDifficulty === 'master' ? '大師 / Master' : '標準 / Standard';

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
          <button
            type="button"
            className="btn btn--header home-btn"
            onClick={(event) => handleModeSwitch(event, 'select')}
          >
            模式首頁 / Home
          </button>

          <div
            className="segmented-control mode-switcher"
            role="group"
            aria-label="遊戲模式 / Game Mode"
          >
            <button
              type="button"
              className={
                mode === 'solo'
                  ? 'segmented-btn segmented-btn--active'
                  : 'segmented-btn'
              }
              aria-pressed={mode === 'solo'}
              onClick={(event) => handleModeSwitch(event, 'solo')}
            >
              單人 / Solo
            </button>
            <button
              type="button"
              className={
                mode === 'vs-ai'
                  ? 'segmented-btn segmented-btn--active'
                  : 'segmented-btn'
              }
              aria-pressed={mode === 'vs-ai'}
              onClick={(event) => handleModeSwitch(event, 'vs-ai')}
            >
              對戰 AI / Vs. AI
            </button>
          </div>

          {!isVsAi ? (
            <span className="best-badge" title="歷史個人最佳分數">
              <span className="best-label">最佳紀錄 / Best</span>
              <strong className="best-value">
                {history.bestScore === null ? '—' : history.bestScore}
              </strong>
            </span>
          ) : (
            <span className="best-badge" title="對戰 AI 累計戰績">
              <span className="best-label">戰績 / W-L-D</span>
              <strong className="best-value">
                {aiHistory.stats.wins}-{aiHistory.stats.losses}-
                {aiHistory.stats.draws}
              </strong>
            </span>
          )}

          <button
            type="button"
            className="btn btn--header"
            aria-expanded={isHistoryOpen}
            aria-haspopup="dialog"
            onClick={handleHistoryToggle}
          >
            {isVsAi ? '對戰紀錄 / History' : '歷史紀錄 / History'}
          </button>

          <button
            type="button"
            className="btn btn--header"
            onClick={handleNewGameClick}
          >
            {isVsAi ? '新對戰 / New Match' : '新局 / New Game'}
          </button>
        </div>
      </header>

      {!isVsAi && state.phase === 'GAME_OVER' && (
        <GameOverBanner
          totalScore={getTotalScore(state.scores)}
          isNewBest={isNewBest}
          canUndo={canUndoScore(state)}
          onUndoLastScore={handleSoloUndo}
          onPlayAgain={startNewSoloGame}
        />
      )}

      {isVsAi && (
        <MatchControlsBar
          state={aiMatch}
          speed={aiPrefs.aiSpeed}
          onSelectDifficulty={handleSelectDifficulty}
          onToggleSpeed={handleToggleAiSpeed}
          onSkipAiTurn={handleSkipAiTurn}
        />
      )}

      {isVsAi &&
        aiMatch.phase === 'MATCH_OVER' &&
        aiMatch.winner !== null && (
          <MatchOverBanner
            winner={aiMatch.winner}
            playerTotal={getTotalScore(aiMatch.playerScores)}
            aiTotal={getTotalScore(aiMatch.aiScores)}
            difficulty={aiMatch.difficulty}
            onRematch={() => startNewMatch(aiMatch.difficulty)}
          />
        )}

      <DiceTray
        mode={mode}
        dice={isVsAi ? aiMatch.dice : state.dice}
        locked={isVsAi ? aiMatch.locked : state.locked}
        rollsUsed={isVsAi ? aiMatch.rollsUsed : state.rollsUsed}
        isUnrolled={
          isVsAi
            ? aiMatch.phase === 'AWAITING_FIRST_ROLL'
            : state.phase === 'AWAITING_FIRST_ROLL'
        }
        isGameOver={
          isVsAi ? aiMatch.phase === 'MATCH_OVER' : state.phase === 'GAME_OVER'
        }
        isAiTurn={isAiTurn}
        canRoll={activeCanRoll}
        canToggle={activeCanToggle}
        canUndo={activeCanUndo}
        suggestedLocks={
          peekExpanded &&
          !isAiTurn &&
          (isVsAi ? aiMatch.phase === 'IN_TURN' : state.phase === 'IN_TURN')
            ? suggestedLocks
            : null
        }
        onRoll={isVsAi ? handleMatchRoll : handleSoloRoll}
        onToggleLock={isVsAi ? handleMatchToggleLock : handleSoloToggleLock}
        onUndo={handleSoloUndo}
      />

      <ReviewBanner
        evaluation={lastReview}
        isEnabled={coachPrefs.reviewEnabled}
      />

      <CoachPanel
        scores={isVsAi ? aiMatch.playerScores : state.scores}
        dice={isVsAi ? aiMatch.dice : state.dice}
        rollsUsed={isVsAi ? aiMatch.rollsUsed : state.rollsUsed}
        phase={coachPhase}
        isAiTurn={isAiTurn}
        isExpanded={peekExpanded}
        reviewEnabled={coachPrefs.reviewEnabled}
        onToggleExpanded={handleTogglePeekExpanded}
        onToggleReviewEnabled={handleToggleReviewEnabled}
        onSuggestLocks={setSuggestedLocks}
      />

      {!isVsAi ? (
        <ScorecardTable
          state={state}
          onCommitCategory={handleSoloCommitScore}
          onRequestZeroConfirm={handleRequestZeroConfirm}
        />
      ) : (
        <MatchScorecardTable
          state={aiMatch}
          onCommitCategory={handleMatchCommitScore}
          onRequestZeroConfirm={handleRequestZeroConfirm}
        />
      )}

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
        title={
          isVsAi
            ? '開始新對戰 / Start New Match'
            : '開始新局 / Start New Game'
        }
        message={
          isVsAi
            ? '目前對戰尚有進度，確定要放棄並開始新對戰嗎？ / Current match is in progress. Discard it and start a new match?'
            : '目前對局尚有進度，確定要放棄並開始新的一局嗎？ / Current game is in progress. Discard it and start a new game?'
        }
        confirmLabel={isVsAi ? '確定開新對戰 / New Match' : '確定開新局 / New Game'}
        cancelLabel="取消 / Cancel"
        onConfirm={handleConfirmNewGame}
        onCancel={handleCancelNewGame}
      />

      <ConfirmModal
        isOpen={pendingDifficulty !== null}
        title="切換難度並開始新對戰 / Change Difficulty"
        message={`目前對戰尚有進度，確定要放棄並切換至「${pendingDifficultyLabel}」開始新對戰嗎？ / Discard current match and start a new ${pendingDifficultyLabel} match?`}
        confirmLabel="切換並開新對戰 / Switch"
        cancelLabel="取消 / Cancel"
        onConfirm={handleConfirmDifficulty}
        onCancel={handleCancelDifficulty}
      />

      {!isVsAi ? (
        <HistoryDrawer
          isOpen={isHistoryOpen}
          history={history}
          onClose={handleCloseHistory}
        />
      ) : (
        <MatchHistoryDrawer
          isOpen={isHistoryOpen}
          history={aiHistory}
          onClose={handleCloseHistory}
        />
      )}
    </main>
  );
}
