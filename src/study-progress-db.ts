import type { SQLiteDatabase } from 'expo-sqlite';
import { recordStudyMistakes, type MistakeDetails } from './mistakes-db';
import { localReviewDay } from './review';
import { deriveStudyProgress, studyDayForActivity } from './study-progress';
import { activeStreakTargets, sameStreakTargets, type ScheduledStreakTargets, type StreakTargets } from './streak-targets';

export async function initializeStreakTargets(db: SQLiteDatabase, now = new Date()) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS streak_targets (
      effective_on TEXT PRIMARY KEY NOT NULL,
      grammar_count INTEGER NOT NULL CHECK (grammar_count >= 1),
      card_count INTEGER NOT NULL CHECK (card_count >= 1),
      translation_count INTEGER NOT NULL DEFAULT 1 CHECK (translation_count >= 1)
    );
    CREATE TABLE IF NOT EXISTS streak_rules (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      translation_rules_start_on TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS translation_practice (
      id TEXT PRIMARY KEY NOT NULL,
      completed_on TEXT NOT NULL,
      question_count INTEGER NOT NULL CHECK (question_count >= 1)
    );
    CREATE INDEX IF NOT EXISTS translation_practice_completed_on ON translation_practice (completed_on);
  `);
  await db.withExclusiveTransactionAsync(async transaction => {
    const columns = await transaction.getAllAsync<{ name: string }>('PRAGMA table_info(streak_targets)');
    if (!columns.some(column => column.name === 'translation_count')) {
      await transaction.execAsync('ALTER TABLE streak_targets ADD COLUMN translation_count INTEGER NOT NULL DEFAULT 1 CHECK (translation_count >= 1)');
    }
    await transaction.runAsync('INSERT OR IGNORE INTO streak_rules (id, translation_rules_start_on) VALUES (1, ?)', localReviewDay(now));
  });
}

function listTargets(db: SQLiteDatabase) {
  return db.getAllAsync<ScheduledStreakTargets>(`
    SELECT effective_on AS effectiveOn, grammar_count AS grammar, card_count AS cards,
      translation_count AS translations FROM streak_targets ORDER BY effective_on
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
  if (![next.grammar, next.cards, next.translations].every(count => Number.isSafeInteger(count) && count > 0)) {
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
        INSERT INTO streak_targets (effective_on, grammar_count, card_count, translation_count) VALUES (?, ?, ?, ?)
        ON CONFLICT(effective_on) DO UPDATE SET grammar_count = excluded.grammar_count,
          card_count = excluded.card_count, translation_count = excluded.translation_count
      `, effectiveOn, next.grammar, next.cards, next.translations);
    }
  });
}

export async function saveTranslationPractice(db: SQLiteDatabase, session: {
  id: string; questionCount: number; mistakes: readonly (MistakeDetails & { id: string })[];
}, now = new Date()) {
  if (!session.id.trim() || !Number.isSafeInteger(session.questionCount) || session.questionCount < 1) {
    throw new Error('A completed translation practice needs an ID and a positive question count.');
  }
  await db.withExclusiveTransactionAsync(async transaction => {
    const result = await transaction.runAsync(`
      INSERT INTO translation_practice (id, completed_on, question_count) VALUES (?, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `, session.id, localReviewDay(now), session.questionCount);
    if (result.changes) await recordStudyMistakes(transaction, session.mistakes, now);
  });
}

export type DailyStudyActivity = {
  day: string;
  grammar: number;
  masteredLessons: number;
  cards: number;
  reviewLogged: number;
  translations: number;
  translatedQuestions: number;
};

export function listStudyActivity(db: SQLiteDatabase, through: string) {
  return db.getAllAsync<DailyStudyActivity>(`
    WITH activity AS (
      SELECT completed_on AS day, COUNT(*) AS grammar,
        SUM(CASE WHEN kind = 'lesson' AND mastered = 1 THEN 1 ELSE 0 END) AS masteredLessons,
        0 AS cards, 0 AS reviewLogged, 0 AS translations, 0 AS translatedQuestions
      FROM grammar_sessions GROUP BY completed_on
      UNION ALL
      SELECT days.completed_on, 0, 0, COUNT(cards.card_id), 1, 0, 0
      FROM vocabulary_review_days AS days
      LEFT JOIN vocabulary_reviewed_cards AS cards ON cards.completed_on = days.completed_on
      GROUP BY days.completed_on
      UNION ALL
      SELECT completed_on, 0, 0, 0, 0, COUNT(*), SUM(question_count)
      FROM translation_practice GROUP BY completed_on
    )
    SELECT day, SUM(grammar) AS grammar, SUM(masteredLessons) AS masteredLessons, SUM(cards) AS cards,
      MAX(reviewLogged) AS reviewLogged, SUM(translations) AS translations, SUM(translatedQuestions) AS translatedQuestions
    FROM activity WHERE day <= ? GROUP BY day ORDER BY day
  `, through);
}

export async function getStudyProgress(db: SQLiteDatabase, now = new Date()) {
  const today = localReviewDay(now);
  const [history, rows, rules] = await Promise.all([
    listTargets(db), listStudyActivity(db, today),
    db.getFirstAsync<{ startOn: string }>('SELECT translation_rules_start_on AS startOn FROM streak_rules WHERE id = 1'),
  ]);
  if (!rules) throw new Error('Streak rules have not been initialized.');
  const progress = deriveStudyProgress(rows.map(row =>
    studyDayForActivity(row, activeStreakTargets(history, row.day), rules.startOn)), now);
  const todayActivity = rows.find(row => row.day === today);
  return {
    ...progress,
    targets: activeStreakTargets(history, today),
    grammarCount: (today >= rules.startOn ? todayActivity?.masteredLessons : todayActivity?.grammar) ?? 0,
    reviewedCount: today >= rules.startOn ? todayActivity?.cards ?? 0 : Math.max(todayActivity?.cards ?? 0, todayActivity?.reviewLogged ?? 0),
    translationCount: todayActivity?.translations ?? 0,
  };
}

export type DailyStudyProgress = Awaited<ReturnType<typeof getStudyProgress>>;
