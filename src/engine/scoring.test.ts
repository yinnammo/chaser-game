import { describe, expect, it } from 'vitest';
import {
  getAllCategoryPreviews,
  getTotalScore,
  scorecardToBitmask,
  scoreCategory,
} from './scoring';
import { CATEGORY_ORDER, type CategoryId, type Dice, type Scorecard } from './types';

function createEmptyScorecard(): Scorecard {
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

describe('scoreCategory', () => {
  describe('unsorted input and immutability', () => {
    it('scores unsorted straight [5,3,1,4,2] as 40 without mutating input', () => {
      const dice: Dice = Object.freeze([5, 3, 1, 4, 2] as const);
      expect(scoreCategory(dice, 'straight')).toBe(40);
      expect(dice).toEqual([5, 3, 1, 4, 2]);
    });

    it('scores unsorted even_straight [6,4,2,5,3] as 30 without mutating input', () => {
      const dice: Dice = Object.freeze([6, 4, 2, 5, 3] as const);
      expect(scoreCategory(dice, 'even_straight')).toBe(30);
      expect(dice).toEqual([6, 4, 2, 5, 3]);
    });
  });

  describe('asymmetric straights and 4-in-a-row rejection', () => {
    it('scores [1,2,3,4,5] as 40 for straight and 0 for even_straight', () => {
      const dice: Dice = [1, 2, 3, 4, 5];
      expect(scoreCategory(dice, 'straight')).toBe(40);
      expect(scoreCategory(dice, 'even_straight')).toBe(0);
    });

    it('scores [2,3,4,5,6] as 30 for even_straight and 0 for straight', () => {
      const dice: Dice = [2, 3, 4, 5, 6];
      expect(scoreCategory(dice, 'even_straight')).toBe(30);
      expect(scoreCategory(dice, 'straight')).toBe(0);
    });

    it('rejects 4-in-a-row dice for both straights', () => {
      const gapHigh: Dice = [1, 2, 3, 4, 6];
      const duplicateFour: Dice = [1, 2, 3, 4, 4];

      expect(scoreCategory(gapHigh, 'straight')).toBe(0);
      expect(scoreCategory(gapHigh, 'even_straight')).toBe(0);
      expect(scoreCategory(duplicateFour, 'straight')).toBe(0);
      expect(scoreCategory(duplicateFour, 'even_straight')).toBe(0);
    });
  });

  describe('chase_off and downward compatibility', () => {
    it('scores [5,5,5,5,5] across all categories with downward compatibility', () => {
      const dice: Dice = [5, 5, 5, 5, 5];

      expect(scoreCategory(dice, 'chase_off')).toBe(50);
      expect(scoreCategory(dice, 'straight')).toBe(0);
      expect(scoreCategory(dice, 'even_straight')).toBe(0);
      expect(scoreCategory(dice, 'four_dice')).toBe(25);
      expect(scoreCategory(dice, 'full_house')).toBe(25);
      expect(scoreCategory(dice, 'choice')).toBe(25);
      expect(scoreCategory(dice, 'six_beans')).toBe(0);
      expect(scoreCategory(dice, 'five_beans')).toBe(25);
      expect(scoreCategory(dice, 'four_beans')).toBe(0);
      expect(scoreCategory(dice, 'three_beans')).toBe(0);
      expect(scoreCategory(dice, 'two_beans')).toBe(0);
      expect(scoreCategory(dice, 'aces')).toBe(0);
    });

    it('scores non-five-of-a-kind as 0 for chase_off', () => {
      expect(scoreCategory([6, 6, 6, 6, 5], 'chase_off')).toBe(0);
    });
  });

  describe('four_dice', () => {
    it('sums all 5 dice for four-of-a-kind and five-of-a-kind', () => {
      expect(scoreCategory([4, 4, 4, 4, 6], 'four_dice')).toBe(22);
      expect(scoreCategory([6, 6, 6, 6, 6], 'four_dice')).toBe(30);
    });

    it('scores three-of-a-kind and full house as 0', () => {
      expect(scoreCategory([4, 4, 4, 2, 3], 'four_dice')).toBe(0);
      expect(scoreCategory([3, 3, 3, 5, 5], 'four_dice')).toBe(0);
    });
  });

  describe('full_house', () => {
    it('sums all 5 dice instead of returning fixed 25', () => {
      expect(scoreCategory([1, 1, 1, 2, 2], 'full_house')).toBe(7);
      expect(scoreCategory([3, 3, 3, 5, 5], 'full_house')).toBe(19);
      expect(scoreCategory([6, 6, 6, 6, 6], 'full_house')).toBe(30);
    });

    it('scores five-of-a-kind [5,5,5,5,5] as 25', () => {
      expect(scoreCategory([5, 5, 5, 5, 5], 'full_house')).toBe(25);
    });

    it('scores four-of-a-kind [4,4,4,4,2] and non-matching hands as 0', () => {
      expect(scoreCategory([4, 4, 4, 4, 2], 'full_house')).toBe(0);
      expect(scoreCategory([3, 3, 3, 1, 2], 'full_house')).toBe(0);
    });
  });

  describe('choice (requires at least 2 pairs)', () => {
    it('sums all 5 dice when at least 2 pairs exist', () => {
      expect(scoreCategory([4, 4, 4, 4, 1], 'choice')).toBe(17);
      expect(scoreCategory([5, 5, 5, 5, 5], 'choice')).toBe(25);
      expect(scoreCategory([3, 3, 3, 2, 2], 'choice')).toBe(13);
      expect(scoreCategory([2, 2, 5, 5, 1], 'choice')).toBe(15);
    });

    it('scores 0 when fewer than 2 pairs exist', () => {
      expect(scoreCategory([3, 3, 3, 1, 2], 'choice')).toBe(0);
      expect(scoreCategory([6, 6, 1, 2, 3], 'choice')).toBe(0);
      expect(scoreCategory([1, 2, 3, 4, 6], 'choice')).toBe(0);
    });
  });

  describe('beans categories', () => {
    const cases: Array<[CategoryId, Dice, number]> = [
      ['six_beans', [6, 6, 6, 6, 6], 30],
      ['six_beans', [6, 1, 6, 2, 3], 12],
      ['six_beans', [1, 2, 3, 4, 5], 0],
      ['five_beans', [5, 5, 5, 5, 5], 25],
      ['five_beans', [5, 2, 3, 5, 1], 10],
      ['five_beans', [1, 2, 3, 4, 6], 0],
      ['four_beans', [4, 4, 4, 4, 4], 20],
      ['four_beans', [4, 1, 2, 3, 5], 4],
      ['four_beans', [1, 2, 3, 5, 6], 0],
      ['three_beans', [3, 3, 3, 3, 3], 15],
      ['three_beans', [3, 3, 1, 2, 4], 6],
      ['three_beans', [1, 2, 4, 5, 6], 0],
      ['two_beans', [2, 2, 2, 2, 2], 10],
      ['two_beans', [2, 2, 2, 1, 6], 6],
      ['two_beans', [1, 3, 4, 5, 6], 0],
      ['aces', [1, 1, 1, 1, 1], 5],
      ['aces', [1, 2, 1, 4, 1], 3],
      ['aces', [2, 3, 4, 5, 6], 0],
    ];

    it.each(cases)('scores %s with %j as %i', (category, dice, expected) => {
      expect(scoreCategory(dice, category)).toBe(expected);
    });
  });
});

describe('getTotalScore', () => {
  it('returns 0 for an empty scorecard', () => {
    expect(getTotalScore(createEmptyScorecard())).toBe(0);
  });

  it('equals theoretical maximum of 315', () => {
    const maxScorecard: Scorecard = {
      chase_off: 50,
      straight: 40,
      even_straight: 30,
      four_dice: 30,
      full_house: 30,
      choice: 30,
      six_beans: 30,
      five_beans: 25,
      four_beans: 20,
      three_beans: 15,
      two_beans: 10,
      aces: 5,
    };

    expect(getTotalScore(maxScorecard)).toBe(315);
  });

  it('does NOT award an Upper Section Bonus when Beans sum >= 63', () => {
    const scorecard = createEmptyScorecard();
    scorecard.six_beans = 30;
    scorecard.five_beans = 25;
    scorecard.four_beans = 20;

    expect(getTotalScore(scorecard)).toBe(75);
  });

  it('handles categories scored as 0 accurately', () => {
    const scorecard = createEmptyScorecard();
    scorecard.chase_off = 0;
    scorecard.straight = 40;
    scorecard.aces = 0;

    expect(getTotalScore(scorecard)).toBe(40);
  });
});

describe('scorecardToBitmask', () => {
  it('returns 0 when all categories are null', () => {
    expect(scorecardToBitmask(createEmptyScorecard())).toBe(0);
  });

  it('treats scored 0 as filled for chase_off (bit 0 -> 1)', () => {
    const scorecard = createEmptyScorecard();
    scorecard.chase_off = 0;
    expect(scorecardToBitmask(scorecard)).toBe(1);
  });

  it('treats scored 0 as filled for aces (bit 11 -> 2048)', () => {
    const scorecard = createEmptyScorecard();
    scorecard.aces = 0;
    expect(scorecardToBitmask(scorecard)).toBe(2048);
  });

  it('maps each CATEGORY_ORDER entry to its exact bit position', () => {
    CATEGORY_ORDER.forEach((category, index) => {
      const scorecard = createEmptyScorecard();
      scorecard[category] = 0;
      expect(scorecardToBitmask(scorecard)).toBe(1 << index);
    });
  });

  it('returns 4095 when all 12 categories are filled (including zeros)', () => {
    const scorecard: Scorecard = {
      chase_off: 0,
      straight: 40,
      even_straight: 0,
      four_dice: 20,
      full_house: 0,
      choice: 15,
      six_beans: 0,
      five_beans: 15,
      four_beans: 8,
      three_beans: 0,
      two_beans: 4,
      aces: 0,
    };

    expect(scorecardToBitmask(scorecard)).toBe(4095);
  });
});

describe('getAllCategoryPreviews', () => {
  it('returns null for a category already scored 0 and 0 for an unfilled category scoring 0', () => {
    const dice: Dice = [1, 2, 3, 4, 6];
    const scorecard = createEmptyScorecard();
    scorecard.chase_off = 0;
    scorecard.six_beans = 6;

    const previews = getAllCategoryPreviews(dice, scorecard);

    expect(previews.chase_off).toBeNull();
    expect(previews.six_beans).toBeNull();
    expect(previews.straight).toBe(0);
    expect(previews.even_straight).toBe(0);
    expect(previews.four_dice).toBe(0);
    expect(previews.full_house).toBe(0);
    expect(previews.choice).toBe(0);
    expect(previews.five_beans).toBe(0);
    expect(previews.four_beans).toBe(4);
    expect(previews.three_beans).toBe(3);
    expect(previews.two_beans).toBe(2);
    expect(previews.aces).toBe(1);
  });

  it('returns all null when every category is filled', () => {
    const scorecard: Scorecard = {
      chase_off: 0,
      straight: 0,
      even_straight: 0,
      four_dice: 0,
      full_house: 0,
      choice: 0,
      six_beans: 0,
      five_beans: 0,
      four_beans: 0,
      three_beans: 0,
      two_beans: 0,
      aces: 0,
    };

    const previews = getAllCategoryPreviews([5, 5, 5, 5, 5], scorecard);

    for (const category of CATEGORY_ORDER) {
      expect(previews[category]).toBeNull();
    }
  });

  it('does not mutate input dice or scorecard', () => {
    const dice: Dice = Object.freeze([5, 3, 1, 4, 2] as const);
    const scorecard = Object.freeze(createEmptyScorecard());

    const previews = getAllCategoryPreviews(dice, scorecard);

    expect(previews.straight).toBe(40);
    expect(dice).toEqual([5, 3, 1, 4, 2]);
    expect(scorecard.straight).toBeNull();
  });
});
