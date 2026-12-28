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
