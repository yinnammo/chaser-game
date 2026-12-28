import {
  CATEGORY_ORDER,
  type CategoryId,
  type Dice,
  type Scorecard,
} from './types';

type FaceCounts = [number, number, number, number, number, number];

function getFaceCounts(dice: Dice): FaceCounts {
  const counts: FaceCounts = [0, 0, 0, 0, 0, 0];
  for (const die of dice) {
    counts[die - 1] = (counts[die - 1] ?? 0) + 1;
  }
  return counts;
}

function sumDice(dice: Dice): number {
  let total = 0;
  for (const die of dice) {
    total += die;
  }
  return total;
}

function countPairs(counts: FaceCounts): number {
  let pairs = 0;
  for (const count of counts) {
    pairs += Math.floor(count / 2);
  }
  return pairs;
}

export function scoreCategory(dice: Dice, category: CategoryId): number {
  const counts = getFaceCounts(dice);
  const nonZeroDesc = counts.filter((count) => count > 0).sort((a, b) => b - a);
  const [firstCount = 0, secondCount = 0] = nonZeroDesc;

  switch (category) {
    case 'chase_off':
      return firstCount === 5 ? 50 : 0;
    case 'straight':
      return counts[0] === 1 &&
        counts[1] === 1 &&
        counts[2] === 1 &&
        counts[3] === 1 &&
        counts[4] === 1 &&
        counts[5] === 0
        ? 40
        : 0;
    case 'even_straight':
      return counts[0] === 0 &&
        counts[1] === 1 &&
        counts[2] === 1 &&
        counts[3] === 1 &&
        counts[4] === 1 &&
        counts[5] === 1
        ? 30
        : 0;
    case 'four_dice':
      return firstCount >= 4 ? sumDice(dice) : 0;
    case 'full_house':
      return firstCount === 5 || (firstCount === 3 && secondCount === 2)
        ? sumDice(dice)
        : 0;
    case 'choice':
      return countPairs(counts) >= 2 ? sumDice(dice) : 0;
    case 'six_beans':
      return counts[5] * 6;
    case 'five_beans':
      return counts[4] * 5;
    case 'four_beans':
      return counts[3] * 4;
    case 'three_beans':
      return counts[2] * 3;
    case 'two_beans':
      return counts[1] * 2;
    case 'aces':
      return counts[0];
  }
}

export function getTotalScore(scores: Scorecard): number {
  let total = 0;
  for (const category of CATEGORY_ORDER) {
    const value = scores[category];
    if (value !== null) {
      total += value;
    }
  }
  return total;
}

export function scorecardToBitmask(scores: Scorecard): number {
  let mask = 0;
  CATEGORY_ORDER.forEach((category, index) => {
    if (scores[category] !== null) {
      mask |= 1 << index;
    }
  });
  return mask;
}

export function getAllCategoryPreviews(
  dice: Dice,
  scores: Scorecard,
): Record<CategoryId, number | null> {
  const preview = (category: CategoryId): number | null =>
    scores[category] !== null ? null : scoreCategory(dice, category);

  return {
    chase_off: preview('chase_off'),
    straight: preview('straight'),
    even_straight: preview('even_straight'),
    four_dice: preview('four_dice'),
    full_house: preview('full_house'),
    choice: preview('choice'),
    six_beans: preview('six_beans'),
    five_beans: preview('five_beans'),
    four_beans: preview('four_beans'),
    three_beans: preview('three_beans'),
    two_beans: preview('two_beans'),
    aces: preview('aces'),
  };
}
