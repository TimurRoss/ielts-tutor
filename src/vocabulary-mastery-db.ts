import type { SQLiteDatabase } from 'expo-sqlite';
import { reviewIntervals } from './review';
import type { MasteryStage, VocabularyMastery } from './vocabulary-mastery';

const rememberedLevel = reviewIntervals.findIndex(interval => interval >= 14);

export async function getVocabularyMastery(db: SQLiteDatabase, today: string): Promise<VocabularyMastery> {
  const rows = await db.getAllAsync<{ stage: MasteryStage; count: number }>(`
    SELECT CASE
      WHEN reviews.level IS NULL OR reviews.level = 0 THEN 'newOrWeak'
      WHEN reviews.level >= ? AND reviews.due_on > ? THEN 'remembered'
      ELSE 'review'
    END AS stage, COUNT(*) AS count
    FROM cards LEFT JOIN vocabulary_reviews AS reviews ON reviews.card_id = cards.id
    GROUP BY stage
  `, rememberedLevel, today);
  const counts: VocabularyMastery = { remembered: 0, review: 0, newOrWeak: 0 };
  for (const { stage, count } of rows) counts[stage] = count;
  return counts;
}
