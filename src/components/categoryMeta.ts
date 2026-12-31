import type { CategoryId } from '../engine/types';

export interface CategoryMeta {
  /** Concise pure English label for the 6x2 Tavern scorecard. */
  readonly label: string;
  /** Rule summary shown in the Rules modal. */
  readonly ruleSummary: string;
  /** Group classification for the 6x2 layout columns. */
  readonly group: 'specials' | 'beans';
  /** Temporary aliases kept for Slice R-2 components so tsc stays green. */
  readonly zhLabel: string;
  readonly enLabel: string;
  readonly hint: string;
}

export const SPECIAL_CATEGORIES: readonly CategoryId[] = [
  'chase_off',
  'straight',
  'even_straight',
  'four_dice',
  'full_house',
  'choice',
];

export const BEAN_CATEGORIES: readonly CategoryId[] = [
  'six_beans',
  'five_beans',
  'four_beans',
  'three_beans',
  'two_beans',
  'aces',
];

export const CATEGORY_META: Record<CategoryId, CategoryMeta> = {
  chase_off: {
    label: 'Chase Off',
    ruleSummary: '5 of a kind · 50 pts',
    group: 'specials',
    zhLabel: 'Chase Off',
    enLabel: 'Chase Off',
    hint: '5 of a kind · 50 pts',
  },
  straight: {
    label: 'Straight',
    ruleSummary: '1-2-3-4-5 · 40 pts',
    group: 'specials',
    zhLabel: 'Straight',
    enLabel: 'Straight',
    hint: '1-2-3-4-5 · 40 pts',
  },
  even_straight: {
    label: 'Even Str.',
    ruleSummary: '2-3-4-5-6 · 30 pts',
    group: 'specials',
    zhLabel: 'Even Str.',
    enLabel: 'Even Str.',
    hint: '2-3-4-5-6 · 30 pts',
  },
  four_dice: {
    label: 'Four Dice',
    ruleSummary: '4+ of a kind · Sum of all 5',
    group: 'specials',
    zhLabel: 'Four Dice',
    enLabel: 'Four Dice',
    hint: '4+ of a kind · Sum of all 5',
  },
  full_house: {
    label: 'Full House',
    ruleSummary: '3+2 or 5 of a kind · Sum',
    group: 'specials',
    zhLabel: 'Full House',
    enLabel: 'Full House',
    hint: '3+2 or 5 of a kind · Sum',
  },
  choice: {
    label: 'Choice',
    ruleSummary: 'At least 2 pairs · Sum',
    group: 'specials',
    zhLabel: 'Choice',
    enLabel: 'Choice',
    hint: 'At least 2 pairs · Sum',
  },
  six_beans: {
    label: '6 Beans',
    ruleSummary: 'Sum of 6s · 0–30',
    group: 'beans',
    zhLabel: '6 Beans',
    enLabel: '6 Beans',
    hint: 'Sum of 6s · 0–30',
  },
  five_beans: {
    label: '5 Beans',
    ruleSummary: 'Sum of 5s · 0–25',
    group: 'beans',
    zhLabel: '5 Beans',
    enLabel: '5 Beans',
    hint: 'Sum of 5s · 0–25',
  },
  four_beans: {
    label: '4 Beans',
    ruleSummary: 'Sum of 4s · 0–20',
    group: 'beans',
    zhLabel: '4 Beans',
    enLabel: '4 Beans',
    hint: 'Sum of 4s · 0–20',
  },
  three_beans: {
    label: '3 Beans',
    ruleSummary: 'Sum of 3s · 0–15',
    group: 'beans',
    zhLabel: '3 Beans',
    enLabel: '3 Beans',
    hint: 'Sum of 3s · 0–15',
  },
  two_beans: {
    label: '2 Beans',
    ruleSummary: 'Sum of 2s · 0–10',
    group: 'beans',
    zhLabel: '2 Beans',
    enLabel: '2 Beans',
    hint: 'Sum of 2s · 0–10',
  },
  aces: {
    label: 'Aces',
    ruleSummary: 'Sum of 1s · 0–5',
    group: 'beans',
    zhLabel: 'Aces',
    enLabel: 'Aces',
    hint: 'Sum of 1s · 0–5',
  },
};
