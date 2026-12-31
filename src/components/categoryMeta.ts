import type { CategoryId } from '../engine/types';

export interface CategoryMeta {
  /** Concise pure English label for the 6x2 scorecard. */
  readonly label: string;
  /** Ultra-compact single-line rule hint shown beneath the category label. */
  readonly subLabel: string;
  /** Full rule summary shown in the Rules modal. */
  readonly ruleSummary: string;
  /** Group classification for the 6x2 layout columns. */
  readonly group: 'specials' | 'beans';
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
    subLabel: '5 kind · 50',
    ruleSummary: '5 of a kind · 50 pts',
    group: 'specials',
  },
  straight: {
    label: 'Straight',
    subLabel: '1-2-3-4-5 · 40',
    ruleSummary: '1-2-3-4-5 · 40 pts',
    group: 'specials',
  },
  even_straight: {
    label: 'Even Str.',
    subLabel: '2-3-4-5-6 · 30',
    ruleSummary: '2-3-4-5-6 · 30 pts',
    group: 'specials',
  },
  four_dice: {
    label: 'Four Dice',
    subLabel: '4+ kind · Sum',
    ruleSummary: '4+ of a kind · Sum of all 5',
    group: 'specials',
  },
  full_house: {
    label: 'Full House',
    subLabel: '3+2 / 5 · Sum',
    ruleSummary: '3+2 or 5 of a kind · Sum',
    group: 'specials',
  },
  choice: {
    label: 'Choice',
    subLabel: '2+ pairs · Sum',
    ruleSummary: 'At least 2 pairs · Sum',
    group: 'specials',
  },
  six_beans: {
    label: '6 Beans',
    subLabel: 'Sum of 6s',
    ruleSummary: 'Sum of 6s · 0–30',
    group: 'beans',
  },
  five_beans: {
    label: '5 Beans',
    subLabel: 'Sum of 5s',
    ruleSummary: 'Sum of 5s · 0–25',
    group: 'beans',
  },
  four_beans: {
    label: '4 Beans',
    subLabel: 'Sum of 4s',
    ruleSummary: 'Sum of 4s · 0–20',
    group: 'beans',
  },
  three_beans: {
    label: '3 Beans',
    subLabel: 'Sum of 3s',
    ruleSummary: 'Sum of 3s · 0–15',
    group: 'beans',
  },
  two_beans: {
    label: '2 Beans',
    subLabel: 'Sum of 2s',
    ruleSummary: 'Sum of 2s · 0–10',
    group: 'beans',
  },
  aces: {
    label: 'Aces',
    subLabel: 'Sum of 1s',
    ruleSummary: 'Sum of 1s · 0–5',
    group: 'beans',
  },
};
