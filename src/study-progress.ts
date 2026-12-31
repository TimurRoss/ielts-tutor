import { localReviewDay } from './review';
import type { StreakTargets } from './streak-targets';

export type StudyDay = { day: string; grammar: boolean; review: boolean; translation: boolean };

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function studyDayForActivity(
  activity: { day: string; grammar: number; masteredLessons: number; cards: number; reviewLogged: number; translations: number },
  targets: StreakTargets,
  rulesStartOn: string,
): StudyDay {
  const currentRules = activity.day >= rulesStartOn;
  return {
    day: activity.day,
    grammar: (currentRules ? activity.masteredLessons : activity.grammar) >= targets.grammar,
    review: (currentRules ? activity.cards : Math.max(activity.cards, activity.reviewLogged)) >= targets.cards,
    translation: !currentRules || activity.translations >= targets.translations,
  };
}

export function deriveStudyProgress(days: StudyDay[], now: Date) {
  const today = localReviewDay(now);
  const todayActivity = days.find(day => day.day === today);
  const earned = new Set(days.filter(day => day.grammar && day.review && day.translation).map(day => day.day));
  const weekOffset = (now.getDay() + 6) % 7;
  const week = weekdays.map((name, index) => {
    const day = localReviewDay(now, index - weekOffset);
    return { day, name, completed: day <= today && earned.has(day), isToday: day === today };
  });

  // Yesterday's streak remains active while the learner still has time to finish today.
  let offset = earned.has(today) ? 0 : -1;
  let streak = 0;
  while (earned.has(localReviewDay(now, offset))) {
    streak += 1;
    offset -= 1;
  }

  return {
    streak,
    week,
    weeklyTotal: week.filter(day => day.completed).length,
    grammarDone: todayActivity?.grammar ?? false,
    reviewDone: todayActivity?.review ?? false,
    translationDone: todayActivity?.translation ?? false,
    translationCount: 0,
  };
}

export type StudyProgress = ReturnType<typeof deriveStudyProgress>;
