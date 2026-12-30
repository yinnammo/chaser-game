import { chooseAiAction, type AiDifficulty } from './aiPolicy';
import {
  createEmptyScorecard,
  defaultGenerateGameId,
  INITIAL_DICE,
  UNLOCKED_DICE,
} from './gameReducer';
import { getTotalScore, scoreCategory, scorecardToBitmask } from './scoring';
import type { MaskTables } from './solver/dp';
import type {
  CategoryId,
  Dice,
  DiceLocks,
  DieIndex,
  DieValue,
  GameIdGenerator,
  RngFn,
  Scorecard,
} from './types';

export type { AiDifficulty } from './aiPolicy';

export type MatchActor = 'PLAYER' | 'AI';
export type MatchPhase = 'AWAITING_FIRST_ROLL' | 'IN_TURN' | 'MATCH_OVER';
export type MatchWinner = 'PLAYER_WIN' | 'AI_WIN' | 'DRAW';

export type AiStepRecord =
  | {
      readonly type: 'ROLL';
      readonly round: number;
      readonly rollNumber: 1;
      readonly dice: Dice;
    }
  | {
      readonly type: 'LOCK';
      readonly round: number;
      readonly rollNumber: 1 | 2;
      readonly keepValues: readonly DieValue[];
      readonly locks: DiceLocks;
    }
  | {
      readonly type: 'REROLL';
      readonly round: number;
      readonly rollNumber: 2 | 3;
      readonly keepValues: readonly DieValue[];
      readonly dice: Dice;
    }
  | {
      readonly type: 'SCORE';
      readonly round: number;
      readonly category: CategoryId;
      readonly score: number;
    };

export interface PendingAiReroll {
  readonly keepValues: readonly DieValue[];
  readonly locks: DiceLocks;
}

export interface MatchState {
  readonly matchId: string;
  readonly difficulty: AiDifficulty;
  readonly firstActor: MatchActor;
  readonly activeActor: MatchActor;
  readonly round: number; // 1..12
  readonly phase: MatchPhase;
  readonly dice: Dice;
  readonly locked: DiceLocks;
  readonly rollsUsed: 0 | 1 | 2 | 3;
  readonly playerScores: Scorecard;
  readonly aiScores: Scorecard;
  readonly pendingAiReroll: PendingAiReroll | null;
  readonly lastAiStep: AiStepRecord | null;
  readonly winner: MatchWinner | null;
}

export type MatchAction =
  | { readonly type: 'PLAYER_ROLL_DICE' }
  | { readonly type: 'PLAYER_TOGGLE_LOCK'; readonly index: DieIndex }
  | { readonly type: 'PLAYER_COMMIT_SCORE'; readonly category: CategoryId }
  | {
      readonly type: 'NEW_MATCH';
      readonly difficulty: AiDifficulty;
      readonly matchId?: string;
    };

const MAX_AI_STEPS_PER_TURN = 10;
const FINAL_ROUND = 12;

function cloneDice(dice: Dice): Dice {
  return [dice[0], dice[1], dice[2], dice[3], dice[4]];
}

function cloneLocks(locked: DiceLocks): DiceLocks {
  return [locked[0], locked[1], locked[2], locked[3], locked[4]];
}

function cloneScorecard(scores: Scorecard): Scorecard {
  return {
    chase_off: scores.chase_off,
    straight: scores.straight,
    even_straight: scores.even_straight,
    four_dice: scores.four_dice,
    full_house: scores.full_house,
    choice: scores.choice,
    six_beans: scores.six_beans,
    five_beans: scores.five_beans,
    four_beans: scores.four_beans,
    three_beans: scores.three_beans,
    two_beans: scores.two_beans,
    aces: scores.aces,
  };
}

function rollDie(rng: RngFn): DieValue {
  const raw = Math.floor(rng() * 6) + 1;
  if (raw <= 1) return 1;
  if (raw === 2) return 2;
  if (raw === 3) return 3;
  if (raw === 4) return 4;
  if (raw === 5) return 5;
  return 6;
}

function rollAllDice(rng: RngFn): Dice {
  return [rollDie(rng), rollDie(rng), rollDie(rng), rollDie(rng), rollDie(rng)];
}

function rerollUnlockedDice(dice: Dice, locks: DiceLocks, rng: RngFn): Dice {
  return [
    locks[0] ? dice[0] : rollDie(rng),
    locks[1] ? dice[1] : rollDie(rng),
    locks[2] ? dice[2] : rollDie(rng),
    locks[3] ? dice[3] : rollDie(rng),
    locks[4] ? dice[4] : rollDie(rng),
  ];
}

function isAllLocked(locked: DiceLocks): boolean {
  return locked[0] && locked[1] && locked[2] && locked[3] && locked[4];
}

function computeWinner(
  playerScores: Scorecard,
  aiScores: Scorecard,
): MatchWinner {
  const playerTotal = getTotalScore(playerScores);
  const aiTotal = getTotalScore(aiScores);
  if (playerTotal > aiTotal) return 'PLAYER_WIN';
  if (aiTotal > playerTotal) return 'AI_WIN';
  return 'DRAW';
}

function advanceTurnAfterScore(
  state: MatchState,
  nextPlayerScores: Scorecard,
  nextAiScores: Scorecard,
  nextLastAiStep: AiStepRecord | null,
): MatchState {
  const isFirstActor = state.activeActor === state.firstActor;
  if (isFirstActor) {
    const nextActor: MatchActor = state.firstActor === 'PLAYER' ? 'AI' : 'PLAYER';
    return {
      matchId: state.matchId,
      difficulty: state.difficulty,
      firstActor: state.firstActor,
      activeActor: nextActor,
      round: state.round,
      phase: 'AWAITING_FIRST_ROLL',
      dice: cloneDice(state.dice),
      locked: cloneLocks(UNLOCKED_DICE),
      rollsUsed: 0,
      playerScores: nextPlayerScores,
      aiScores: nextAiScores,
      pendingAiReroll: null,
      lastAiStep: nextLastAiStep,
      winner: null,
    };
  }

  if (state.round >= FINAL_ROUND) {
    return {
      matchId: state.matchId,
      difficulty: state.difficulty,
      firstActor: state.firstActor,
      activeActor: state.activeActor,
      round: FINAL_ROUND,
      phase: 'MATCH_OVER',
      dice: cloneDice(state.dice),
      locked: cloneLocks(UNLOCKED_DICE),
      rollsUsed: 0,
      playerScores: nextPlayerScores,
      aiScores: nextAiScores,
      pendingAiReroll: null,
      lastAiStep: nextLastAiStep,
      winner: computeWinner(nextPlayerScores, nextAiScores),
    };
  }

  return {
    matchId: state.matchId,
    difficulty: state.difficulty,
    firstActor: state.firstActor,
    activeActor: state.firstActor,
    round: state.round + 1,
    phase: 'AWAITING_FIRST_ROLL',
    dice: cloneDice(state.dice),
    locked: cloneLocks(UNLOCKED_DICE),
    rollsUsed: 0,
    playerScores: nextPlayerScores,
    aiScores: nextAiScores,
    pendingAiReroll: null,
    lastAiStep: nextLastAiStep,
    winner: null,
  };
}

export function createInitialMatchState(
  difficulty: AiDifficulty,
  rng: RngFn = Math.random,
  matchId?: string,
  generateMatchId: GameIdGenerator = defaultGenerateGameId,
): MatchState {
  const firstActor: MatchActor = rng() < 0.5 ? 'PLAYER' : 'AI';
  return {
    matchId: matchId ?? generateMatchId(),
    difficulty,
    firstActor,
    activeActor: firstActor,
    round: 1,
    phase: 'AWAITING_FIRST_ROLL',
    dice: cloneDice(INITIAL_DICE),
    locked: cloneLocks(UNLOCKED_DICE),
    rollsUsed: 0,
    playerScores: createEmptyScorecard(),
    aiScores: createEmptyScorecard(),
    pendingAiReroll: null,
    lastAiStep: null,
    winner: null,
  };
}

export function canPlayerRollDice(state: MatchState): boolean {
  if (state.activeActor !== 'PLAYER') {
    return false;
  }
  if (state.phase === 'AWAITING_FIRST_ROLL') {
    return true;
  }
  if (state.phase === 'IN_TURN') {
    return state.rollsUsed < 3 && !isAllLocked(state.locked);
  }
  return false;
}

export function canPlayerToggleLock(state: MatchState): boolean {
  return (
    state.activeActor === 'PLAYER' &&
    state.phase === 'IN_TURN' &&
    state.rollsUsed < 3
  );
}

export function canPlayerCommitScore(
  state: MatchState,
  category: CategoryId,
): boolean {
  return (
    state.activeActor === 'PLAYER' &&
    state.phase === 'IN_TURN' &&
    state.playerScores[category] === null
  );
}

export function matchReducer(
  state: MatchState,
  action: MatchAction,
  rng: RngFn = Math.random,
  generateMatchId: GameIdGenerator = defaultGenerateGameId,
): MatchState {
  switch (action.type) {
    case 'NEW_MATCH':
      return createInitialMatchState(
        action.difficulty,
        rng,
        action.matchId,
        generateMatchId,
      );

    case 'PLAYER_ROLL_DICE': {
      if (!canPlayerRollDice(state)) {
        return state;
      }

      if (state.phase === 'AWAITING_FIRST_ROLL') {
        const nextDice = rollAllDice(rng);
        return {
          ...state,
          phase: 'IN_TURN',
          rollsUsed: 1,
          dice: nextDice,
          locked: cloneLocks(UNLOCKED_DICE),
          playerScores: cloneScorecard(state.playerScores),
          aiScores: cloneScorecard(state.aiScores),
        };
      }

      const nextDice = rerollUnlockedDice(state.dice, state.locked, rng);
      const nextRollsUsed = (state.rollsUsed + 1) as 2 | 3;
      return {
        ...state,
        rollsUsed: nextRollsUsed,
        dice: nextDice,
        locked: cloneLocks(state.locked),
        playerScores: cloneScorecard(state.playerScores),
        aiScores: cloneScorecard(state.aiScores),
      };
    }

    case 'PLAYER_TOGGLE_LOCK': {
      if (!canPlayerToggleLock(state)) {
        return state;
      }
      const nextLocked: [boolean, boolean, boolean, boolean, boolean] = [
        state.locked[0],
        state.locked[1],
        state.locked[2],
        state.locked[3],
        state.locked[4],
      ];
      nextLocked[action.index] = !nextLocked[action.index];
      return {
        ...state,
        dice: cloneDice(state.dice),
        locked: nextLocked,
        playerScores: cloneScorecard(state.playerScores),
        aiScores: cloneScorecard(state.aiScores),
      };
    }

    case 'PLAYER_COMMIT_SCORE': {
      if (!canPlayerCommitScore(state, action.category)) {
        return state;
      }
      const nextPlayerScores = cloneScorecard(state.playerScores);
      nextPlayerScores[action.category] = scoreCategory(state.dice, action.category);
      const nextAiScores = cloneScorecard(state.aiScores);
      return advanceTurnAfterScore(
        state,
        nextPlayerScores,
        nextAiScores,
        state.lastAiStep,
      );
    }
  }
}

export function stepAiTurn(
  state: MatchState,
  evTable: Float64Array,
  rng: RngFn = Math.random,
  maskTables?: MaskTables,
): MatchState {
  if (state.phase === 'MATCH_OVER' || state.activeActor !== 'AI') {
    return state;
  }

  // Case 1: First roll of AI's turn.
  if (state.phase === 'AWAITING_FIRST_ROLL') {
    const nextDice = rollAllDice(rng);
    return {
      ...state,
      phase: 'IN_TURN',
      rollsUsed: 1,
      dice: nextDice,
      locked: cloneLocks(UNLOCKED_DICE),
      playerScores: cloneScorecard(state.playerScores),
      aiScores: cloneScorecard(state.aiScores),
      pendingAiReroll: null,
      lastAiStep: {
        type: 'ROLL',
        round: state.round,
        rollNumber: 1,
        dice: cloneDice(nextDice),
      },
    };
  }

  // Case 2: Execute committed reroll from previous LOCK tick without re-querying policy.
  if (state.pendingAiReroll !== null) {
    const pending = state.pendingAiReroll;
    const nextDice = rerollUnlockedDice(state.dice, pending.locks, rng);
    const nextRollsUsed = (state.rollsUsed + 1) as 2 | 3;
    return {
      ...state,
      rollsUsed: nextRollsUsed,
      dice: nextDice,
      locked: cloneLocks(pending.locks),
      playerScores: cloneScorecard(state.playerScores),
      aiScores: cloneScorecard(state.aiScores),
      pendingAiReroll: null,
      lastAiStep: {
        type: 'REROLL',
        round: state.round,
        rollNumber: nextRollsUsed,
        keepValues: [...pending.keepValues],
        dice: cloneDice(nextDice),
      },
    };
  }

  // Case 3: Decide next AI action (SCORE, LOCK for partial reroll, or immediate full REROLL).
  const mask = scorecardToBitmask(state.aiScores);
  const rollsUsed = state.rollsUsed as 1 | 2 | 3;
  const action = chooseAiAction(
    state.difficulty,
    mask,
    state.dice,
    rollsUsed,
    evTable,
    rng,
    maskTables,
  );

  if (action.type === 'SCORE') {
    const nextPlayerScores = cloneScorecard(state.playerScores);
    const nextAiScores = cloneScorecard(state.aiScores);
    nextAiScores[action.category] = action.immediateScore;
    const stepRecord: AiStepRecord = {
      type: 'SCORE',
      round: state.round,
      category: action.category,
      score: action.immediateScore,
    };
    return advanceTurnAfterScore(state, nextPlayerScores, nextAiScores, stepRecord);
  }

  if (action.keepValues.length > 0) {
    const locks = cloneLocks(action.suggestedLocks);
    const keepValues = [...action.keepValues];
    return {
      ...state,
      dice: cloneDice(state.dice),
      locked: locks,
      playerScores: cloneScorecard(state.playerScores),
      aiScores: cloneScorecard(state.aiScores),
      pendingAiReroll: {
        keepValues,
        locks,
      },
      lastAiStep: {
        type: 'LOCK',
        round: state.round,
        rollNumber: rollsUsed as 1 | 2,
        keepValues,
        locks,
      },
    };
  }

  // keepValues.length === 0: reroll all 5 immediately without an empty LOCK tick.
  const nextDice = rollAllDice(rng);
  const nextRollsUsed = (rollsUsed + 1) as 2 | 3;
  return {
    ...state,
    rollsUsed: nextRollsUsed,
    dice: nextDice,
    locked: cloneLocks(UNLOCKED_DICE),
    playerScores: cloneScorecard(state.playerScores),
    aiScores: cloneScorecard(state.aiScores),
    pendingAiReroll: null,
    lastAiStep: {
      type: 'REROLL',
      round: state.round,
      rollNumber: nextRollsUsed,
      keepValues: [],
      dice: cloneDice(nextDice),
    },
  };
}

export function resolveAiTurnInstant(
  state: MatchState,
  evTable: Float64Array,
  rng: RngFn = Math.random,
  maskTables?: MaskTables,
): MatchState {
  let current = state;
  let steps = 0;

  while (current.activeActor === 'AI' && current.phase !== 'MATCH_OVER') {
    steps += 1;
    if (steps > MAX_AI_STEPS_PER_TURN) {
      throw new Error(
        `AI turn exceeded maximum safety cap of ${MAX_AI_STEPS_PER_TURN} atomic steps (round ${current.round}).`,
      );
    }
    current = stepAiTurn(current, evTable, rng, maskTables);
  }

  return current;
}
