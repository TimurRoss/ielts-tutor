import { localReviewDay } from '../src/review';
import { activityLevel, getStudyPeriod, summarizeStudyPeriod } from '../src/study-statistics';

const newYear = new Date(2027, 0, 1, 12);

test('navigates calendar months and Monday weeks across a year boundary', () => {
  const month = getStudyPeriod(newYear, 'month', -1);
  expect([localReviewDay(month.first), localReviewDay(month.last), month.leading]).toEqual(['2026-12-01', '2026-12-31', 1]);
  const week = getStudyPeriod(newYear, 'week', 0);
  expect([localReviewDay(week.first), localReviewDay(week.last), week.leading]).toEqual(['2026-12-28', '2027-01-03', 0]);
  expect(getStudyPeriod(new Date(2028, 2, 31, 12), 'month', -1).dates).toHaveLength(29);
});

test('counts legacy review days without inventing card counts and ignores out-of-period activity', () => {
  const rows = new Map([
    ['2026-12-30', { day: '2026-12-30', grammar: 0, masteredLessons: 0, cards: 0, reviewLogged: 1, translations: 0, translatedQuestions: 0 }],
    ['2027-01-01', { day: '2027-01-01', grammar: 2, masteredLessons: 1, cards: 14, reviewLogged: 1, translations: 2, translatedQuestions: 16 }],
    ['2027-01-04', { day: '2027-01-04', grammar: 1, masteredLessons: 1, cards: 30, reviewLogged: 1, translations: 1, translatedQuestions: 8 }],
  ]);
  expect(summarizeStudyPeriod(rows, getStudyPeriod(newYear, 'week', 0).dates))
    .toEqual({ activeDays: 2, grammar: 2, cards: 14, translations: 2, translatedQuestions: 16, hasUnknownCardCounts: true });
  expect([undefined, ...rows.values()].map(activityLevel)).toEqual([0, 1, 3, 4]);
});

test('counts translation-only days as active', () => {
  const activity = { day: '2027-01-01', grammar: 0, masteredLessons: 0, cards: 0, reviewLogged: 0, translations: 1, translatedQuestions: 8 };
  expect(activityLevel(activity)).toBe(1);
  expect(summarizeStudyPeriod(new Map([[activity.day, activity]]), [newYear]))
    .toMatchObject({ activeDays: 1, translations: 1, translatedQuestions: 8 });
});
