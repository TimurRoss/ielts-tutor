import { dueDateForLevel, isWrittenAnswerCorrect, localReviewDay, nextReviewLevel } from '../src/review';

const today = new Date(2026, 11, 31, 23, 55);

test('adds calendar days across a year boundary', () => {
  expect(localReviewDay(today)).toBe('2026-12-31');
  expect(dueDateForLevel(today, 0)).toBe('2027-01-01');
  expect(dueDateForLevel(today, nextReviewLevel(0, true))).toBe('2027-01-03');
});

test('caps intervals and resets missed cards to tomorrow', () => {
  expect(nextReviewLevel(6, true)).toBe(6);
  expect(nextReviewLevel(6, false)).toBe(0);
});

test('strict marking tolerates spacing and preserves case, punctuation and spelling', () => {
  expect(isWrittenAnswerCorrect('  a   regular practice ', 'a regular practice', 'strict')).toBe(true);
  expect(isWrittenAnswerCorrect('Habit', 'habit', 'strict')).toBe(false);
  expect(isWrittenAnswerCorrect('habit.', 'habit', 'strict')).toBe(false);
  expect(isWrittenAnswerCorrect('habti', 'habit', 'strict')).toBe(false);
});

test('lenient marking accepts one typo in longer single words and common formatting differences', () => {
  expect(isWrittenAnswerCorrect('HABTI.', 'habit', 'lenient')).toBe(true);
  expect(isWrittenAnswerCorrect('habitt', 'habit', 'lenient')).toBe(true);
  expect(isWrittenAnswerCorrect('CAN’T.', "can't", 'lenient')).toBe(true);
  expect(isWrittenAnswerCorrect('hab', 'habit', 'lenient')).toBe(false);
  expect(isWrittenAnswerCorrect('cat', 'car', 'lenient')).toBe(false);
  expect(isWrittenAnswerCorrect('regular practices', 'regular practice', 'lenient')).toBe(false);
});
