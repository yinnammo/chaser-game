export type DieValue = 1 | 2 | 3 | 4 | 5 | 6;
export type Dice = readonly [DieValue, DieValue, DieValue, DieValue, DieValue];
export type DiceLocks = readonly [boolean, boolean, boolean, boolean, boolean];

export const CATEGORY_ORDER = [
  'chase_off',
  'straight',
  'even_straight',
  'four_dice',
  'full_house',
  'choice',
  'six_beans',
  'five_beans',
  'four_beans',
  'three_beans',
  'two_beans',
  'aces',
] as const;

export type CategoryId = (typeof CATEGORY_ORDER)[number];
export type Scorecard = Record<CategoryId, number | null>;
export type RngFn = () => number;

export type DieIndex = 0 | 1 | 2 | 3 | 4;
export type RollsUsed = 0 | 1 | 2 | 3;
export type TurnNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type GamePhase = 'AWAITING_FIRST_ROLL' | 'IN_TURN' | 'GAME_OVER';
export type GameIdGenerator = () => string;

export interface UndoSnapshot {
  readonly turn: TurnNumber;
  readonly rollsUsed: 1 | 2 | 3;
  readonly dice: Dice;
  readonly locked: DiceLocks;
  readonly scores: Scorecard;
}

export interface BaseGameState {
  readonly gameId: string;
  readonly dice: Dice;
  readonly locked: DiceLocks;
  readonly scores: Scorecard;
  readonly undoSnapshot: UndoSnapshot | null;
}

export interface AwaitingFirstRollState extends BaseGameState {
  readonly phase: 'AWAITING_FIRST_ROLL';
  readonly turn: TurnNumber;
  readonly rollsUsed: 0;
}

export interface InTurnState extends BaseGameState {
  readonly phase: 'IN_TURN';
  readonly turn: TurnNumber;
  readonly rollsUsed: 1 | 2 | 3;
}

export interface GameOverState extends BaseGameState {
  readonly phase: 'GAME_OVER';
  readonly turn: 12;
  readonly rollsUsed: 0;
}

export type GameState =
  | AwaitingFirstRollState
  | InTurnState
  | GameOverState;

export type GameAction =
  | { type: 'ROLL_DICE' }
  | { type: 'TOGGLE_LOCK'; index: DieIndex }
  | { type: 'COMMIT_SCORE'; category: CategoryId }
  | { type: 'UNDO_SCORE' }
  | { type: 'NEW_GAME'; gameId?: string };
