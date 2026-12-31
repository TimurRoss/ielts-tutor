import { localReviewDay } from './review';
import type { DailyStudyActivity } from './study-progress-db';

export type StudyPeriod = 'week' | 'month';

export function getStudyPeriod(now: Date, period: StudyPeriod, offset: number) {
  const first = new Date(now.getFullYear(), now.getMonth(), 1, 12);
  if (period === 'month') first.setMonth(first.getMonth() + offset);
  else first.setDate(now.getDate() - (now.getDay() + 6) % 7 + offset * 7);

  const dayCount = period === 'week' ? 7 : new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const dates = Array.from({ length: dayCount }, (_, index) => {
    const date = new Date(first);
    date.setDate(first.getDate() + index);
    return date;
  });
  return { first, last: dates[dates.length - 1], dates, leading: (first.getDay() + 6) % 7 };
}

export function activityLevel(activity?: DailyStudyActivity) {
  if (!activity) return 0;
  const total = activity.grammar + activity.cards + activity.translations;
  if (total >= 30) return 4;
  if (total >= 15) return 3;
  if (total >= 5) return 2;
  return total || activity.reviewLogged ? 1 : 0;
}

export function summarizeStudyPeriod(activity: Map<string, DailyStudyActivity>, dates: Date[]) {
  const totals = { activeDays: 0, grammar: 0, cards: 0, translations: 0, translatedQuestions: 0, hasUnknownCardCounts: false };
  for (const date of dates) {
    const day = activity.get(localReviewDay(date));
    if (!day) continue;
    if (activityLevel(day)) totals.activeDays += 1;
    totals.grammar += day.grammar;
    totals.cards += day.cards;
    totals.translations += day.translations;
    totals.translatedQuestions += day.translatedQuestions;
    if (day.reviewLogged && !day.cards) totals.hasUnknownCardCounts = true;
  }
  return totals;
}
