import type { SQLiteDatabase } from 'expo-sqlite';
import {
  deleteVocabularyCard, getVocabularyReviewSettings, initializeVocabulary, listCards, recordQuickVocabularyReview,
  recordVocabularyReview, saveVocabularyReviewSettings,
} from '../src/vocabulary-db';

type TestParameter = string | number | null;
type SqliteStatement = {
  run: (...parameters: TestParameter[]) => { changes: number | bigint };
  get: (...parameters: TestParameter[]) => Record<string, unknown> | undefined;
  all: (...parameters: TestParameter[]) => Record<string, unknown>[];
};
type SqliteConnection = {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
  close: () => void;
};
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (path: string) => SqliteConnection };

class TestDatabase {
  constructor(private readonly database = new DatabaseSync(':memory:')) {}

  async execAsync(sql: string) { this.database.exec(sql); }
  async runAsync(sql: string, ...parameters: (string | number | null)[]) {
    const result = this.database.prepare(sql).run(...parameters);
    return { changes: Number(result.changes) };
  }
  async getFirstAsync(sql: string, ...parameters: (string | number | null)[]) {
    return this.database.prepare(sql).get(...parameters) ?? null;
  }
  async getAllAsync(sql: string, ...parameters: TestParameter[]) {
    return this.database.prepare(sql).all(...parameters);
  }
  async prepareAsync(sql: string) {
    return {
      executeAsync: (...parameters: (string | number | null)[]) => this.runAsync(sql, ...parameters),
      finalizeAsync: async () => {},
    };
  }
  async withExclusiveTransactionAsync(callback: (transaction: SQLiteDatabase) => Promise<void>) {
    this.database.exec('BEGIN IMMEDIATE');
    try {
      await callback(this as unknown as SQLiteDatabase);
      this.database.exec('COMMIT');
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }
  close() { this.database.close(); }
}

let database: TestDatabase;
let db: SQLiteDatabase;
const now = new Date(2026, 11, 31, 12);
const mistake = { id: 'quick-session-1', topicId: 'education', prompt: 'A regular practice', answer: 'wrong', correction: 'habit' };

beforeEach(async () => {
  database = new TestDatabase();
  db = database as unknown as SQLiteDatabase;
  await initializeVocabulary(db, []);
  await db.runAsync('INSERT INTO cards (id, topic_id, term, definition) VALUES (1, ?, ?, ?)', 'education', 'habit', 'A regular practice');
  await db.runAsync('INSERT INTO vocabulary_reviews (card_id, due_on, level) VALUES (1, ?, 3)', '2027-01-20');
  await db.execAsync('CREATE TABLE study_mistakes (id TEXT PRIMARY KEY, occurred_on TEXT, recorded_at TEXT, kind TEXT, topic TEXT, difficulty TEXT, prompt TEXT, answer TEXT, correction TEXT, feedback TEXT)');
});

afterEach(() => database.close());

test('stores all settings and returns defaults before the first save', async () => {
  expect(await getVocabularyReviewSettings(db)).toEqual({ mode: 'flip', direction: 'term-first', answerMode: 'lenient' });
  const settings = { mode: 'written', direction: 'mixed', answerMode: 'strict' } as const;
  await saveVocabularyReviewSettings(db, settings);
  await initializeVocabulary(db, []);
  expect(await getVocabularyReviewSettings(db)).toEqual(settings);
});

test('quick misses shorten the schedule once and retain an earlier existing due date', async () => {
  await db.runAsync('UPDATE vocabulary_reviews SET due_on = ? WHERE card_id = 1', '2027-01-03');
  await recordQuickVocabularyReview(db, 1, false, now, [1], mistake);
  await recordQuickVocabularyReview(db, 1, false, now, [1], mistake);
  expect(await db.getFirstAsync('SELECT level, due_on AS dueOn FROM vocabulary_reviews WHERE card_id = 1'))
    .toMatchObject({ level: 2, dueOn: '2027-01-03' });
  expect(await db.getFirstAsync('SELECT COUNT(*) AS count FROM study_mistakes')).toMatchObject({ count: 1 });
});

test('rolls back a quick miss if the final completion fails and allows a safe retry', async () => {
  await expect(recordQuickVocabularyReview(db, 1, false, now, [1, 2], mistake)).rejects.toThrow();
  expect(await db.getFirstAsync('SELECT level, due_on AS dueOn FROM vocabulary_reviews WHERE card_id = 1'))
    .toMatchObject({ level: 3, dueOn: '2027-01-20' });
  await recordQuickVocabularyReview(db, 1, false, now, [1], mistake);
  expect(await db.getFirstAsync('SELECT level, due_on AS dueOn FROM vocabulary_reviews WHERE card_id = 1'))
    .toMatchObject({ level: 2, dueOn: '2027-01-07' });
});

test('quick correct leaves the schedule unchanged and scheduled misses back up one level', async () => {
  await recordQuickVocabularyReview(db, 1, true, now, [1]);
  expect(await db.getFirstAsync('SELECT level, due_on AS dueOn FROM vocabulary_reviews WHERE card_id = 1'))
    .toMatchObject({ level: 3, dueOn: '2027-01-20' });
  await db.runAsync('UPDATE vocabulary_reviews SET due_on = ? WHERE card_id = 1', '2026-12-31');
  await recordVocabularyReview(db, 1, false, now);
  expect(await db.getFirstAsync('SELECT level, due_on AS dueOn FROM vocabulary_reviews WHERE card_id = 1'))
    .toMatchObject({ level: 2, dueOn: '2027-01-07' });
});


test('seeds the 19 bundled Quizlet sets once and keeps deleted starter cards removed', async () => {
  await initializeVocabulary(db);
  expect(await db.getFirstAsync('SELECT COUNT(*) AS count FROM vocabulary_starter_sets')).toMatchObject({ count: 19 });
  expect(await db.getFirstAsync('SELECT COUNT(*) AS count FROM cards')).toMatchObject({ count: 440 });
  const bilingual = (await listCards(db, 'daily-routine')).find(card => card.definition.includes('строгий режим'));
  expect(bilingual).toBeDefined();
  if (!bilingual) throw new Error('Missing imported bilingual card.');
  await deleteVocabularyCard(db, bilingual.id);
  await initializeVocabulary(db);
  expect(await listCards(db, 'daily-routine')).not.toContainEqual(bilingual);
  expect(await db.getFirstAsync('SELECT COUNT(*) AS count FROM cards')).toMatchObject({ count: 439 });
});
