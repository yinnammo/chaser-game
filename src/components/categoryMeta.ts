import type { CategoryId } from '../engine/types';

export interface CategoryMeta {
  readonly zhLabel: string;
  readonly enLabel: string;
  readonly hint: string;
}

export const CATEGORY_META: Record<CategoryId, CategoryMeta> = {
  chase_off: {
    zhLabel: '五同花',
    enLabel: 'Chase off',
    hint: '5 同點 = 50',
  },
  straight: {
    zhLabel: '順點',
    enLabel: 'Straight',
    hint: '1-2-3-4-5 = 40',
  },
  even_straight: {
    zhLabel: '次順點',
    enLabel: 'Even Straight',
    hint: '2-3-4-5-6 = 30',
  },
  four_dice: {
    zhLabel: '四同',
    enLabel: 'Four Dice',
    hint: '≥ 4 同點 · 總和',
  },
  full_house: {
    zhLabel: '福爾蒙斯',
    enLabel: 'Full House',
    hint: '3+2 或 5 同 · 總和',
  },
  choice: {
    zhLabel: '兩對',
    enLabel: 'Choice',
    hint: '至少兩對 / 2+ pairs · 總和',
  },
  six_beans: {
    zhLabel: '六豆',
    enLabel: 'Six Beans',
    hint: '6 點總和 (0–30)',
  },
  five_beans: {
    zhLabel: '五豆',
    enLabel: 'Five Beans',
    hint: '5 點總和 (0–25)',
  },
  four_beans: {
    zhLabel: '四豆',
    enLabel: 'Four Beans',
    hint: '4 點總和 (0–20)',
  },
  three_beans: {
    zhLabel: '三豆',
    enLabel: 'Three Beans',
    hint: '3 點總和 (0–15)',
  },
  two_beans: {
    zhLabel: '二豆',
    enLabel: 'Two Beans',
    hint: '2 點總和 (0–10)',
  },
  aces: {
    zhLabel: '一豆',
    enLabel: 'Aces',
    hint: '1 點總和 (0–5)',
  },
};
