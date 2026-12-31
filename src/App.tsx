import {
  useCallback,
  useEffect,
  useState,
  type MouseEvent,
} from 'react';
import { useI18n } from './i18n/useI18n';
import type { Messages } from './i18n/messages';
import { CoachPanel } from './components/CoachPanel';
import { ConfirmModal } from './components/ConfirmModal';
import { DiceTray } from './components/DiceTray';
import { GameOverBanner } from './components/GameOverBanner';
import { HistoryDrawer } from './components/HistoryDrawer';
import { MatchHistoryDrawer } from './components/MatchHistoryDrawer';
import { MatchOverBanner } from './components/MatchOverBanner';
import { MatchScorecardTable } from './components/MatchScorecardTable';
import { ModeSelectScreen } from './components/ModeSelectScreen';
import { ReviewBanner } from './components/ReviewBanner';
import { RulesModal } from './components/RulesModal';
import { ScorecardTable } from './components/ScorecardTable';
import { SettingsSheet } from './components/SettingsSheet';
import { TopIconBar } from './components/TopIconBar';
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

function formatAiTicker(match: MatchState, t: Messages): string {
  if (match.phase === 'MATCH_OVER') {
    if (match.winner === 'PLAYER_WIN') return t.ticker.matchWin;
    if (match.winner === 'AI_WIN') return t.ticker.matchLoss;
    return t.ticker.matchDraw;
  }

  const step = match.lastAiStep;
  if (step === null) {
    if (match.round === 1 && match.rollsUsed === 0) {
      return match.firstActor === 'AI'
        ? t.ticker.coinAiFirst
        : t.ticker.coinYouFirst;
    }
    return match.activeActor === 'AI'
      ? t.ticker.aiThinking
      : match.rollsUsed === 0
        ? t.ticker.yourRoll
        : t.ticker.yourPick;
  }

  switch (step.type) {
    case 'ROLL':
      return t.ticker.aiRolled(step.dice.join(', '));
    case 'LOCK':
      return step.keepValues.length > 0
        ? t.ticker.aiLocked(step.keepValues.join(', '))
        : t.ticker.aiRerollingAll;
    case 'REROLL':
      return step.keepValues.length > 0
        ? t.ticker.aiKeptReroll(step.keepValues.join(', '), step.dice.join(', '))
        : t.ticker.aiRerolledAll(step.dice.join(', '));
    case 'SCORE': {
      const meta = t.categories[step.category];
      return t.ticker.aiScored(meta.label, step.score);
    }
  }
}

export function App() {
  const { t } = useI18n();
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
  const [isRulesOpen, setIsRulesOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isEndOverlayDismissed, setIsEndOverlayDismissed] =
    useState<boolean>(false);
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
      setIsEndOverlayDismissed(false);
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
        setIsEndOverlayDismissed(false);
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
    setIsEndOverlayDismissed(false);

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
    setIsEndOverlayDismissed(false);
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
      setIsEndOverlayDismissed(false);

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
      if (event.detail > 0) {
        event.currentTarget.blur();
      }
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
      setIsRulesOpen(false);
      setIsSettingsOpen(false);
      setIsEndOverlayDismissed(false);
      setMode(nextMode);
    },
    [mode],
  );

  // Do NOT clear suggestedLocks on close so Coach suggestions stay highlighted on dice.
  const handleToggleCoach = useCallback(() => {
    setPeekExpanded((prev) => {
      const next = !prev;
      if (next) {
        setIsRulesOpen(false);
        setIsSettingsOpen(false);
        setIsHistoryOpen(false);
      }
      return next;
    });
  }, []);

  const handleCloseCoach = useCallback(() => {
    setPeekExpanded(false);
  }, []);

  const handleToggleRules = useCallback(() => {
    setIsRulesOpen((prev) => {
      const next = !prev;
      if (next) {
        setPeekExpanded(false);
        setIsSettingsOpen(false);
        setIsHistoryOpen(false);
      }
      return next;
    });
  }, []);

  const handleCloseRules = useCallback(() => {
    setIsRulesOpen(false);
  }, []);

  const handleToggleSettings = useCallback(() => {
    setIsSettingsOpen((prev) => {
      const next = !prev;
      if (next) {
        setPeekExpanded(false);
        setIsRulesOpen(false);
        setIsHistoryOpen(false);
      }
      return next;
    });
  }, []);

  const handleCloseSettings = useCallback(() => {
    setIsSettingsOpen(false);
  }, []);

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
      if (event.detail > 0) {
        event.currentTarget.blur();
      }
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

  const handleHistoryToggle = useCallback(() => {
    setIsHistoryOpen((prev) => {
      const next = !prev;
      if (next) {
        setPeekExpanded(false);
        setIsRulesOpen(false);
        setIsSettingsOpen(false);
      }
      return next;
    });
  }, []);

  const handleCloseHistory = useCallback(() => {
    setIsHistoryOpen(false);
  }, []);

  const handleDismissReview = useCallback(() => {
    setLastReview(null);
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
    isHistoryOpen ||
    isRulesOpen ||
    isSettingsOpen ||
    peekExpanded;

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

  const zeroMeta =
    pendingZeroCategory !== null ? t.categories[pendingZeroCategory] : null;

  const coachPhase: 'AWAITING_FIRST_ROLL' | 'IN_TURN' | 'GAME_OVER' = isVsAi
    ? aiMatch.phase === 'MATCH_OVER'
      ? 'GAME_OVER'
      : aiMatch.phase
    : state.phase;

  const pendingDifficultyLabel =
    pendingDifficulty === 'master' ? t.settings.master : t.settings.standard;

  const roundLabel = isVsAi
    ? `R${aiMatch.round}/12`
    : `R${state.turn}/12`;

  const turnBadgeLabel = isVsAi
    ? aiMatch.phase === 'MATCH_OVER'
      ? t.topBar.over
      : aiMatch.activeActor === 'AI'
        ? t.topBar.aiTurn
        : t.topBar.yourTurn
    : state.phase === 'GAME_OVER'
      ? t.topBar.over
      : t.topBar.yourTurn;

  const turnBadgeVariant: 'player' | 'ai' | 'over' = isVsAi
    ? aiMatch.phase === 'MATCH_OVER'
      ? 'over'
      : aiMatch.activeActor === 'AI'
        ? 'ai'
        : 'player'
    : state.phase === 'GAME_OVER'
      ? 'over'
      : 'player';

  const soloTotal = getTotalScore(state.scores);
  const playerTotal = getTotalScore(aiMatch.playerScores);
  const aiTotal = getTotalScore(aiMatch.aiScores);
  const scoreDiff = playerTotal - aiTotal;

  return (
    <div className="tavern-viewport">
      <main className="tavern-app">
        <TopIconBar
          roundLabel={roundLabel}
          turnBadgeLabel={turnBadgeLabel}
          turnBadgeVariant={turnBadgeVariant}
          isCoachOpen={peekExpanded}
          isRulesOpen={isRulesOpen}
          isHistoryOpen={isHistoryOpen}
          isSettingsOpen={isSettingsOpen}
          onHome={(event) => handleModeSwitch(event, 'select')}
          onToggleRules={handleToggleRules}
          onToggleCoach={handleToggleCoach}
          onToggleHistory={handleHistoryToggle}
          onToggleSettings={handleToggleSettings}
        />

        {!isVsAi ? (
          <section
            className="tavern-score-strip"
            aria-label={t.scoreStrip.soloAria}
          >
            <div className="tavern-score-strip-solo">
              <div className="tavern-stat-pair">
                <span className="tavern-stat-label">{t.scoreStrip.score}</span>
                <strong className="tavern-stat-num tavern-stat-num--gold">
                  {soloTotal}
                </strong>
              </div>
              <div className="tavern-stat-sep" aria-hidden="true" />
              <div className="tavern-stat-pair">
                <span className="tavern-stat-label">{t.scoreStrip.best}</span>
                <strong className="tavern-stat-num">
                  {history.bestScore === null ? '—' : history.bestScore}
                </strong>
              </div>
              <span className="tavern-solo-hint">
                {state.phase === 'GAME_OVER'
                  ? t.scoreStrip.finalScore
                  : state.phase === 'AWAITING_FIRST_ROLL'
                    ? t.scoreStrip.rollToStart
                    : t.scoreStrip.tapGoldCell}
              </span>
            </div>
          </section>
        ) : (
          <section
            className="tavern-score-strip"
            aria-label={t.scoreStrip.matchAria}
          >
            <div className="tavern-score-strip-match">
              <div className="tavern-match-scores">
                <span className="tavern-actor-score tavern-actor-score--you">
                  {t.scoreStrip.you} <strong>{playerTotal}</strong>
                </span>
                <span
                  className={
                    scoreDiff > 0
                      ? 'tavern-diff-pill tavern-diff-pill--you'
                      : scoreDiff < 0
                        ? 'tavern-diff-pill tavern-diff-pill--ai'
                        : 'tavern-diff-pill'
                  }
                >
                  {scoreDiff > 0
                    ? `+${scoreDiff}`
                    : scoreDiff < 0
                      ? `${scoreDiff}`
                      : t.scoreStrip.tie}
                </span>
                <span className="tavern-actor-score tavern-actor-score--ai">
                  {t.scoreStrip.ai} <strong>{aiTotal}</strong>
                </span>
                <span className="tavern-diff-tag">
                  {aiMatch.difficulty === 'master'
                    ? t.scoreStrip.mst
                    : t.scoreStrip.std}
                </span>
              </div>
              <p className="tavern-ai-ticker" aria-live="polite">
                {formatAiTicker(aiMatch, t)}
              </p>
            </div>
          </section>
        )}

        <div className="tavern-board-area">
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

          {!isVsAi && state.phase === 'GAME_OVER' && !isEndOverlayDismissed && (
            <GameOverBanner
              totalScore={soloTotal}
              isNewBest={isNewBest}
              canUndo={canUndoScore(state)}
              onUndoLastScore={handleSoloUndo}
              onPlayAgain={startNewSoloGame}
              onInspectBoard={() => setIsEndOverlayDismissed(true)}
            />
          )}

          {isVsAi &&
            aiMatch.phase === 'MATCH_OVER' &&
            aiMatch.winner !== null &&
            !isEndOverlayDismissed && (
              <MatchOverBanner
                winner={aiMatch.winner}
                playerTotal={playerTotal}
                aiTotal={aiTotal}
                difficulty={aiMatch.difficulty}
                onRematch={() => startNewMatch(aiMatch.difficulty)}
                onInspectBoard={() => setIsEndOverlayDismissed(true)}
              />
            )}

          <ReviewBanner
            evaluation={lastReview}
            isEnabled={coachPrefs.reviewEnabled}
            onDismiss={handleDismissReview}
          />
        </div>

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
            !isAiTurn &&
            (isVsAi ? aiMatch.phase === 'IN_TURN' : state.phase === 'IN_TURN')
              ? suggestedLocks
              : null
          }
          onRoll={isVsAi ? handleMatchRoll : handleSoloRoll}
          onToggleLock={isVsAi ? handleMatchToggleLock : handleSoloToggleLock}
          onUndo={handleSoloUndo}
          onSkipAiTurn={isVsAi ? handleSkipAiTurn : undefined}
          onNewGame={
            isVsAi
              ? () => startNewMatch(aiMatch.difficulty)
              : startNewSoloGame
          }
        />

        <RulesModal isOpen={isRulesOpen} onClose={handleCloseRules} />

        <SettingsSheet
          isOpen={isSettingsOpen}
          mode={mode}
          aiDifficulty={aiMatch.difficulty}
          aiSpeed={aiPrefs.aiSpeed}
          onClose={handleCloseSettings}
          onSelectMode={handleModeSwitch}
          onSelectDifficulty={handleSelectDifficulty}
          onToggleSpeed={handleToggleAiSpeed}
          onNewGame={handleNewGameClick}
        />

        <CoachPanel
          scores={isVsAi ? aiMatch.playerScores : state.scores}
          dice={isVsAi ? aiMatch.dice : state.dice}
          rollsUsed={isVsAi ? aiMatch.rollsUsed : state.rollsUsed}
          phase={coachPhase}
          isAiTurn={isAiTurn}
          isExpanded={peekExpanded}
          reviewEnabled={coachPrefs.reviewEnabled}
          onClose={handleCloseCoach}
          onToggleReviewEnabled={handleToggleReviewEnabled}
          onSuggestLocks={setSuggestedLocks}
        />

        <ConfirmModal
          isOpen={zeroMeta !== null}
          title={t.confirm.zeroTitle}
          message={
            zeroMeta !== null ? t.confirm.zeroMessage(zeroMeta.label) : ''
          }
          confirmLabel={t.confirm.zeroConfirm}
          cancelLabel={t.confirm.cancel}
          onConfirm={handleConfirmZero}
          onCancel={handleCancelZero}
        />

        <ConfirmModal
          isOpen={isNewGameConfirmOpen}
          title={isVsAi ? t.confirm.newMatchTitle : t.confirm.newGameTitle}
          message={isVsAi ? t.confirm.newMatchMsg : t.confirm.newGameMsg}
          confirmLabel={
            isVsAi ? t.confirm.newMatchConfirm : t.confirm.newGameConfirm
          }
          cancelLabel={t.confirm.cancel}
          onConfirm={handleConfirmNewGame}
          onCancel={handleCancelNewGame}
        />

        <ConfirmModal
          isOpen={pendingDifficulty !== null}
          title={t.confirm.diffTitle}
          message={t.confirm.diffMsg(pendingDifficultyLabel)}
          confirmLabel={t.confirm.diffConfirm}
          cancelLabel={t.confirm.cancel}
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
    </div>
  );
}
