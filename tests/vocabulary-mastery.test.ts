import { masteryStages, totalVocabularyCards, vocabularyGarden } from '../src/vocabulary-mastery';

function flowerTotals(counts: Parameters<typeof vocabularyGarden>[0]) {
  const garden = vocabularyGarden(counts);
  return masteryStages.map(({ key }) => garden.filter(stage => stage === key).length);
}

test('represents the mastery percentages with exactly 100 stably mixed flowers', () => {
  const counts = { remembered: 137, review: 62, newOrWeak: 51 };
  const garden = vocabularyGarden(counts);
  expect(totalVocabularyCards(counts)).toBe(250);
  expect(garden).toHaveLength(100);
  expect(flowerTotals(counts)).toEqual([55, 25, 20]);
  expect(garden.filter((stage, index) => index > 0 && stage !== garden[index - 1]).length).toBeGreaterThan(30);
  expect(vocabularyGarden(counts)).toEqual(garden);
});

test('handles an empty collection, one category, and fractions that do not round evenly', () => {
  expect(vocabularyGarden({ remembered: 0, review: 0, newOrWeak: 0 })).toEqual([]);
  expect(flowerTotals({ remembered: 0, review: 0, newOrWeak: 7 })).toEqual([0, 0, 100]);
  expect(flowerTotals({ remembered: 1, review: 1, newOrWeak: 1 })).toEqual([34, 33, 33]);
});
