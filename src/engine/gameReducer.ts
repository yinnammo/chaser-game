import { scoreCategory } from './scoring';
import {
  CATEGORY_ORDER,
  type AwaitingFirstRollState,
  type Dice,
  type DiceLocks,
  type DieValue,
  type GameAction,
  type GameIdGenerator,
  type GameState,
  type RngFn,
  type Scorecard,
  type TurnNumber,
  type UndoSnapshot,
} from './types';

export const INITIAL_DICE: Dice = [1, 1, 1, 1, 1];
export const UNLOCKED_DICE: DiceLocks = [false, false, false, false, false];

let fallbackIdCounter = 0;

export function defaultGenerateGameId(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID();
  }
  fallbackIdCounter += 1;
  return `game-${Date.now()}-${fallbackIdCounter}`;
}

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

function isAllLocked(locked: DiceLocks): boolean {
  return locked[0] && locked[1] && locked[2] && locked[3] && locked[4];
}

function isScorecardComplete(scores: Scorecard): boolean {
  return CATEGORY_ORDER.every((category) => scores[category] !== null);
}

export function createEmptyScorecard(): Scorecard {
  return {
    chase_off: null,
    straight: null,
    even_straight: null,
    four_dice: null,
    full_house: null,
    choice: null,
    six_beans: null,
    five_beans: null,
    four_beans: null,
    three_beans: null,
    two_beans: null,
    aces: null,
  };
}

export function createInitialGameState(
  gameId?: string,
  generateGameId: GameIdGenerator = defaultGenerateGameId,
): AwaitingFirstRollState {
  return {
    gameId: gameId ?? generateGameId(),
    phase: 'AWAITING_FIRST_ROLL',
    turn: 1,
    rollsUsed: 0,
    dice: cloneDice(INITIAL_DICE),
    locked: cloneLocks(UNLOCKED_DICE),
    scores: createEmptyScorecard(),
    undoSnapshot: null,
  };
}

export function canToggleLock(state: GameState): boolean {
  return state.phase === 'IN_TURN' && state.rollsUsed < 3;
}

export function canRollDice(state: GameState): boolean {
  if (state.phase === 'AWAITING_FIRST_ROLL') {
    return true;
  }
  if (state.phase === 'IN_TURN') {
    return state.rollsUsed < 3 && !isAllLocked(state.locked);
  }
  return false;
}

export function canUndoScore(state: GameState): boolean {
  return (
    (state.phase === 'AWAITING_FIRST_ROLL' || state.phase === 'GAME_OVER') &&
    state.undoSnapshot !== null
  );
}

export function gameReducer(
  state: GameState,
  action: GameAction,
  rng: RngFn = Math.random,
  generateGameId: GameIdGenerator = defaultGenerateGameId,
): GameState {
  switch (action.type) {
    case 'NEW_GAME':
      return createInitialGameState(action.gameId, generateGameId);

    case 'ROLL_DICE': {
      if (state.phase === 'AWAITING_FIRST_ROLL') {
        const nextDice: Dice = [
          rollDie(rng),
          rollDie(rng),
          rollDie(rng),
          rollDie(rng),
          rollDie(rng),
        ];
        return {
          gameId: state.gameId,
          phase: 'IN_TURN',
          turn: state.turn,
          rollsUsed: 1,
          dice: nextDice,
          locked: cloneLocks(UNLOCKED_DICE),
          scores: cloneScorecard(state.scores),
          undoSnapshot: null,
        };
      }

      if (state.phase === 'IN_TURN') {
        if (state.rollsUsed >= 3 || isAllLocked(state.locked)) {
          return state;
        }
        const nextDice: Dice = [
          state.locked[0] ? state.dice[0] : rollDie(rng),
          state.locked[1] ? state.dice[1] : rollDie(rng),
          state.locked[2] ? state.dice[2] : rollDie(rng),
          state.locked[3] ? state.dice[3] : rollDie(rng),
          state.locked[4] ? state.dice[4] : rollDie(rng),
        ];
        const nextRollsUsed = (state.rollsUsed + 1) as 2 | 3;
        return {
          gameId: state.gameId,
          phase: 'IN_TURN',
          turn: state.turn,
          rollsUsed: nextRollsUsed,
          dice: nextDice,
          locked: cloneLocks(state.locked),
          scores: cloneScorecard(state.scores),
          undoSnapshot: null,
        };
      }

      return state;
    }

    case 'TOGGLE_LOCK': {
      if (!canToggleLock(state)) {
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
        scores: cloneScorecard(state.scores),
      };
    }

    case 'COMMIT_SCORE': {
      if (state.phase !== 'IN_TURN') {
        return state;
      }
      if (state.scores[action.category] !== null) {
        return state;
      }

      const undoSnapshot: UndoSnapshot = {
        turn: state.turn,
        rollsUsed: state.rollsUsed,
        dice: cloneDice(state.dice),
        locked: cloneLocks(state.locked),
        scores: cloneScorecard(state.scores),
      };

      const nextScores = cloneScorecard(state.scores);
      nextScores[action.category] = scoreCategory(state.dice, action.category);

      if (isScorecardComplete(nextScores)) {
        return {
          gameId: state.gameId,
          phase: 'GAME_OVER',
          turn: 12,
          rollsUsed: 0,
          dice: cloneDice(state.dice),
          locked: cloneLocks(UNLOCKED_DICE),
          scores: nextScores,
          undoSnapshot,
        };
      }

      const nextTurn = (state.turn + 1) as TurnNumber;
      return {
        gameId: state.gameId,
        phase: 'AWAITING_FIRST_ROLL',
        turn: nextTurn,
        rollsUsed: 0,
        dice: cloneDice(state.dice),
        locked: cloneLocks(UNLOCKED_DICE),
        scores: nextScores,
        undoSnapshot,
      };
    }

    case 'UNDO_SCORE': {
      if (!canUndoScore(state) || state.undoSnapshot === null) {
        return state;
      }
      const snapshot = state.undoSnapshot;
      return {
        gameId: state.gameId,
        phase: 'IN_TURN',
        turn: snapshot.turn,
        rollsUsed: snapshot.rollsUsed,
        dice: cloneDice(snapshot.dice),
        locked: cloneLocks(snapshot.locked),
        scores: cloneScorecard(snapshot.scores),
        undoSnapshot: null,
      };
    }
  }
}
