import { activeStreakTargets, defaultStreakTargets, parseStreakTarget } from '../src/streak-targets';

test('accepts positive whole numbers only', () => {
  expect(parseStreakTarget(' 12 ')).toBe(12);
  for (const value of ['0', '-1', '1.5', '2e3', '', '9007199254740992']) {
    expect(parseStreakTarget(value)).toBeNull();
  }
});

test('uses the goal effective on each local date', () => {
  const history = [
    { effectiveOn: '2026-12-30', grammar: 2, cards: 7, translations: 3 },
    { effectiveOn: '2027-01-02', grammar: 1, cards: 5, translations: 2 },
  ];
  expect(activeStreakTargets(history, '2026-12-29')).toEqual(defaultStreakTargets);
  expect(activeStreakTargets(history, '2026-12-30')).toEqual(history[0]);
  expect(activeStreakTargets(history, '2027-01-01')).toEqual(history[0]);
  expect(activeStreakTargets(history, '2027-01-02')).toEqual(history[1]);
});
