import type { SQLiteDatabase } from 'expo-sqlite';
import { localReviewDay } from './review';
import { deriveStudyProgress } from './study-progress';
import { activeStreakTargets, sameStreakTargets, type ScheduledStreakTargets, type StreakTargets } from './streak-targets';

export function initializeStreakTargets(db: SQLiteDatabase) {
  return db.execAsync(`
    CREATE TABLE IF NOT EXISTS streak_targets (
      effective_on TEXT PRIMARY KEY NOT NULL,
      grammar_count INTEGER NOT NULL CHECK (grammar_count >= 1),
      card_count INTEGER NOT NULL CHECK (card_count >= 1)
    );
  `);
}

function listTargets(db: SQLiteDatabase) {
  return db.getAllAsync<ScheduledStreakTargets>(`
    SELECT effective_on AS effectiveOn, grammar_count AS grammar, card_count AS cards FROM streak_targets ORDER BY effective_on
  `);
}

export async function getStreakTargets(db: SQLiteDatabase, now = new Date()) {
  const today = localReviewDay(now);
  const history = await listTargets(db);
  return {
    current: activeStreakTargets(history, today),
    pending: history.find(target => target.effectiveOn > today) ?? null,
  };
}

export async function saveStreakTargets(db: SQLiteDatabase, next: StreakTargets, now = new Date()) {
  if (![next.grammar, next.cards].every(count => Number.isSafeInteger(count) && count > 0)) {
    throw new Error('Enter whole numbers of at least one.');
  }
  const today = localReviewDay(now);
  const effectiveOn = localReviewDay(now, 1);
  await db.withExclusiveTransactionAsync(async transaction => {
    const current = activeStreakTargets(await listTargets(transaction), today);
    if (sameStreakTargets(current, next)) {
      await transaction.runAsync('DELETE FROM streak_targets WHERE effective_on = ?', effectiveOn);
    } else {
      await transaction.runAsync(`
        INSERT INTO streak_targets (effective_on, grammar_count, card_count) VALUES (?, ?, ?)
        ON CONFLICT(effective_on) DO UPDATE SET grammar_count = excluded.grammar_count, card_count = excluded.card_count
      `, effectiveOn, next.grammar, next.cards);
    }
  });
}

export type DailyStudyActivity = { day: string; grammar: number; cards: number; reviewLogged: number };

export function listStudyActivity(db: SQLiteDatabase, through: string) {
  return db.getAllAsync<DailyStudyActivity>(`
    WITH activity AS (
      SELECT completed_on AS day, COUNT(*) AS grammar, 0 AS cards, 0 AS reviewLogged
      FROM grammar_sessions GROUP BY completed_on
      UNION ALL
      SELECT days.completed_on, 0, COUNT(cards.card_id), 1
      FROM vocabulary_review_days AS days
      LEFT JOIN vocabulary_reviewed_cards AS cards ON cards.completed_on = days.completed_on
      GROUP BY days.completed_on
    )
    SELECT day, SUM(grammar) AS grammar, SUM(cards) AS cards, MAX(reviewLogged) AS reviewLogged
    FROM activity WHERE day <= ? GROUP BY day ORDER BY day
  `, through);
}

export async function getStudyProgress(db: SQLiteDatabase, now = new Date()) {
  const today = localReviewDay(now);
  const [history, rows] = await Promise.all([listTargets(db), listStudyActivity(db, today)]);
  const progress = deriveStudyProgress(rows.map(row => {
    const targets = activeStreakTargets(history, row.day);
    return { day: row.day, grammar: row.grammar >= targets.grammar, review: Math.max(row.cards, row.reviewLogged) >= targets.cards };
  }), now);
  const todayActivity = rows.find(row => row.day === today);
  return {
    ...progress,
    targets: activeStreakTargets(history, today),
    grammarCount: todayActivity?.grammar ?? 0,
    reviewedCount: Math.max(todayActivity?.cards ?? 0, todayActivity?.reviewLogged ?? 0),
  };
}

export type DailyStudyProgress = Awaited<ReturnType<typeof getStudyProgress>>;
