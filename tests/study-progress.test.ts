import { deriveStudyProgress, studyDayForActivity, type StudyDay } from '../src/study-progress';
import { defaultStreakTargets } from '../src/streak-targets';

const both = (day: string): StudyDay => ({ day, grammar: true, review: true, translation: true });
const tuesday = new Date(2026, 11, 29, 21, 30);

test('requires both activities on the same local day', () => {
  const progress = deriveStudyProgress([
    { day: '2026-12-28', grammar: false, review: true, translation: true },
    { day: '2026-12-29', grammar: true, review: false, translation: true },
  ], tuesday);
  expect(progress).toMatchObject({ streak: 0, weeklyTotal: 0, grammarDone: true, reviewDone: false });
});

test('preserves historical goals and requires passed lessons, reviews and translations from migration day', () => {
  const activity = { day: '2026-12-28', grammar: 2, masteredLessons: 0, cards: 0, reviewLogged: 1, translations: 0 };
  const startOn = '2026-12-29';
  expect(studyDayForActivity(activity, defaultStreakTargets, startOn))
    .toEqual({ day: activity.day, grammar: true, review: true, translation: true });
  const today = { ...activity, day: startOn };
  expect(studyDayForActivity(today, defaultStreakTargets, startOn))
    .toEqual({ day: startOn, grammar: false, review: false, translation: false });
  const completed = { ...today, masteredLessons: 1, cards: 1, translations: 1 };
  expect(studyDayForActivity(completed, defaultStreakTargets, startOn)).toEqual(both(startOn));
  expect(deriveStudyProgress([{ ...both(startOn), translation: false }], tuesday).streak).toBe(0);
});

test('preserves yesterday’s streak while today is open and extends it when today is complete', () => {
  const history = [both('2026-12-27'), both('2026-12-28')];
  expect(deriveStudyProgress(history, tuesday)).toMatchObject({ streak: 2, weeklyTotal: 1 });
  const progress = deriveStudyProgress([...history, both('2026-12-29'), both('2026-12-29')], tuesday);
  expect(progress).toMatchObject({ streak: 3, weeklyTotal: 2, grammarDone: true, reviewDone: true });
  expect(progress.week.filter(day => day.isToday).map(day => day.name)).toEqual(['Tuesday']);
});

test('breaks a streak after a full missed day and starts a new one', () => {
  const history = [both('2026-12-27')];
  expect(deriveStudyProgress(history, tuesday).streak).toBe(0);
  expect(deriveStudyProgress([...history, both('2026-12-29')], tuesday).streak).toBe(1);
});

test('does not count stored activity after the current date', () => {
  const progress = deriveStudyProgress([both('2026-12-30')], tuesday);
  expect(progress.weeklyTotal).toBe(0);
  expect(progress.streak).toBe(0);
});
