import type { SQLiteDatabase } from 'expo-sqlite';
import type { Difficulty } from './grammar';
import { localReviewDay } from './review';

export type MistakeKind = 'grammar' | 'translation' | 'vocabulary';
export type MistakeDetails = {
  kind: MistakeKind;
  topic: string | null;
  difficulty: Difficulty | null;
  prompt: string;
  answer: string | null;
  correction: string | null;
  feedback: string | null;
};
export type StudyMistake = MistakeDetails & { id: string; day: string };

export function initializeMistakesHistory(db: SQLiteDatabase) {
  return db.execAsync(`
    CREATE TABLE IF NOT EXISTS study_mistakes (
      id TEXT PRIMARY KEY NOT NULL,
      occurred_on TEXT NOT NULL,
      recorded_at TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('grammar', 'translation', 'vocabulary')),
      topic TEXT,
      difficulty TEXT,
      prompt TEXT NOT NULL,
      answer TEXT,
      correction TEXT,
      feedback TEXT
    );
    CREATE INDEX IF NOT EXISTS study_mistakes_recent ON study_mistakes (occurred_on DESC, recorded_at DESC);
  `);
}

export async function recordStudyMistakes(db: SQLiteDatabase,
  mistakes: readonly (MistakeDetails & { id: string })[], now = new Date()) {
  for (const mistake of mistakes) {
    await db.runAsync(`
      INSERT INTO study_mistakes (id, occurred_on, recorded_at, kind, topic, difficulty, prompt, answer, correction, feedback)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `, mistake.id, localReviewDay(now), now.toISOString(), mistake.kind, mistake.topic, mistake.difficulty,
    mistake.prompt, mistake.answer, mistake.correction, mistake.feedback);
  }
}
