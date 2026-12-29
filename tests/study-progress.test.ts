import { deriveStudyProgress, type StudyDay } from '../src/study-progress';

const both = (day: string): StudyDay => ({ day, grammar: true, review: true });
const tuesday = new Date(2026, 11, 29, 21, 30);

test('requires both activities on the same local day', () => {
  const progress = deriveStudyProgress([
    { day: '2026-12-28', grammar: false, review: true },
    { day: '2026-12-29', grammar: true, review: false },
  ], tuesday);
  expect(progress).toMatchObject({ streak: 0, weeklyTotal: 0, grammarDone: true, reviewDone: false });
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
