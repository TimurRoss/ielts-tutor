import type { SQLiteDatabase } from 'expo-sqlite';
import { localReviewDay } from './review';
import { deriveStudyProgress } from './study-progress';

export async function getStudyProgress(db: SQLiteDatabase, now = new Date()) {
  const rows = await db.getAllAsync<{ day: string; grammar: number; review: number }>(`
    WITH activity AS (
      SELECT completed_on AS day, 1 AS grammar, 0 AS review FROM grammar_sessions GROUP BY completed_on
      UNION ALL
      SELECT completed_on, 0, 1 FROM vocabulary_review_days
    )
    SELECT day, MAX(grammar) AS grammar, MAX(review) AS review
    FROM activity WHERE day <= ? GROUP BY day
  `, localReviewDay(now));
  return deriveStudyProgress(rows.map(row => ({ day: row.day, grammar: !!row.grammar, review: !!row.review })), now);
}
