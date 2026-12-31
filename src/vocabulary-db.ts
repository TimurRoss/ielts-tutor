import type { SQLiteDatabase } from 'expo-sqlite';
import { termKey, type CardText, type SavedCard } from './card-import';
import { recordStudyMistakes } from './mistakes-db';
import { quizletStarterSets, type QuizletStarterSet } from './quizlet-starter';
import { defaultVocabularyReviewSettings, dueDateForLevel, localReviewDay, nextReviewLevel, type VocabularyReviewSettings } from './review';
import { topics } from './topics';

export type VocabularyTopic = { id: string; name: string };
export type VocabularyCard = SavedCard & { topicId: string; dueOn: string; reviewLevel: number };
export type VocabularyMistake = { id: string; topicId: string; prompt: string; answer: string | null; correction: string };

export const newWordsTopicId = 'new-words-inbox';

const featuredTopicIds = ['environment', 'education', 'technology', 'health', 'work', 'society'];
const initialTopics = [
  ...featuredTopicIds.flatMap(id => topics.filter(topic => topic.id === id)),
  ...topics.filter(topic => !featuredTopicIds.includes(topic.id)),
];

export async function initializeVocabulary(db: SQLiteDatabase, starterSets = quizletStarterSets) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      topic_id TEXT NOT NULL,
      term TEXT NOT NULL,
      definition TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS cards_topic_id ON cards (topic_id, id);
    CREATE TABLE IF NOT EXISTS vocabulary_topics (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL COLLATE NOCASE UNIQUE,
      position INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS vocabulary_reviews (
      card_id INTEGER PRIMARY KEY,
      due_on TEXT NOT NULL,
      level INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS vocabulary_reviews_due_on ON vocabulary_reviews (due_on, card_id);
    CREATE TABLE IF NOT EXISTS vocabulary_review_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      mode TEXT NOT NULL CHECK (mode IN ('flip', 'written')),
      direction TEXT NOT NULL CHECK (direction IN ('term-first', 'meaning-first', 'mixed')),
      answer_mode TEXT NOT NULL CHECK (answer_mode IN ('strict', 'lenient'))
    );
    CREATE TABLE IF NOT EXISTS vocabulary_quick_misses (
      id TEXT PRIMARY KEY NOT NULL,
      card_id INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS vocabulary_review_days (
      completed_on TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('scheduled', 'quick'))
    );
    CREATE TABLE IF NOT EXISTS vocabulary_reviewed_cards (
      completed_on TEXT NOT NULL,
      card_id INTEGER NOT NULL,
      PRIMARY KEY (completed_on, card_id)
    );
    CREATE TABLE IF NOT EXISTS vocabulary_starter_sets (
      set_id TEXT PRIMARY KEY NOT NULL
    );
    CREATE TABLE IF NOT EXISTS vocabulary_card_examples (
      card_id INTEGER PRIMARY KEY,
      example TEXT NOT NULL
    );
    CREATE TRIGGER IF NOT EXISTS remove_deleted_card_example
      AFTER DELETE ON cards BEGIN
        DELETE FROM vocabulary_card_examples WHERE card_id = OLD.id;
      END;
    CREATE TRIGGER IF NOT EXISTS remove_deleted_card_review
      AFTER DELETE ON cards BEGIN
        DELETE FROM vocabulary_reviews WHERE card_id = OLD.id;
      END;
    CREATE TRIGGER IF NOT EXISTS remove_deleted_card_quick_misses
      AFTER DELETE ON cards BEGIN
        DELETE FROM vocabulary_quick_misses WHERE card_id = OLD.id;
      END;
  `);
  await db.withExclusiveTransactionAsync(async (transaction) => {
    for (const { id, name } of initialTopics) {
      await transaction.runAsync(`
        INSERT OR IGNORE INTO vocabulary_topics (id, name, position)
        VALUES (?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM vocabulary_topics))
      `, id, name);
    }
    await seedStarterSets(transaction, starterSets);
  });
}

export async function getVocabularyReviewSettings(db: SQLiteDatabase): Promise<VocabularyReviewSettings> {
  const settings = await db.getFirstAsync<VocabularyReviewSettings>(`
    SELECT mode, direction, answer_mode AS answerMode FROM vocabulary_review_settings WHERE id = 1
  `);
  return settings ?? { ...defaultVocabularyReviewSettings };
}

export async function saveVocabularyReviewSettings(db: SQLiteDatabase, settings: VocabularyReviewSettings) {
  await db.runAsync(`
    INSERT INTO vocabulary_review_settings (id, mode, direction, answer_mode) VALUES (1, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET mode = excluded.mode, direction = excluded.direction, answer_mode = excluded.answer_mode
  `, settings.mode, settings.direction, settings.answerMode);
}

function starterCardKey(card: CardText) {
  return JSON.stringify([termKey(card.term), card.definition.trim().normalize('NFC')]);
}

async function seedStarterSets(db: SQLiteDatabase, sets: ReadonlyArray<QuizletStarterSet>) {
  for (const set of sets) {
    const seeded = await db.getFirstAsync('SELECT 1 FROM vocabulary_starter_sets WHERE set_id = ?', set.id);
    if (seeded) continue;
    if (!set.id || !set.cards.length || !await getVocabularyTopic(db, set.topicId)) {
      throw new Error('Invalid bundled vocabulary set.');
    }
    const saved = new Set((await listCards(db, set.topicId)).map(starterCardKey));
    const insert = await db.prepareAsync('INSERT INTO cards (topic_id, term, definition) VALUES (?, ?, ?)');
    try {
      for (const card of set.cards) {
        if (!card.term.trim() || !card.definition.trim()) throw new Error('Invalid bundled vocabulary card.');
        const key = starterCardKey(card);
        if (saved.has(key)) continue;
        await insert.executeAsync(set.topicId, card.term, card.definition);
        saved.add(key);
      }
    } finally {
      await insert.finalizeAsync();
    }
    await db.runAsync('INSERT INTO vocabulary_starter_sets (set_id) VALUES (?)', set.id);
  }
}

export function getVocabularyTopics(db: SQLiteDatabase) {
  return db.getAllAsync<VocabularyTopic>('SELECT id, name FROM vocabulary_topics ORDER BY position, id');
}

export function getVocabularyTopic(db: SQLiteDatabase, id: string) {
  return db.getFirstAsync<VocabularyTopic>('SELECT id, name FROM vocabulary_topics WHERE id = ?', id);
}

async function insertVocabularyTopic(db: SQLiteDatabase, name: string): Promise<VocabularyTopic> {
  const trimmed = name.trim().replace(/\s+/gu, ' ');
  if (!trimmed) throw new Error('Enter a topic name.');
  if (trimmed.length > 80) throw new Error('Use 80 characters or fewer for the topic name.');
  const existing = await db.getFirstAsync('SELECT 1 FROM vocabulary_topics WHERE name = ?', trimmed);
  if (existing) throw new Error('A topic with this name already exists.');
  const random = await db.getFirstAsync<{ id: string }>("SELECT 'custom-' || lower(hex(randomblob(16))) AS id");
  if (!random) throw new Error('Could not create this topic.');
  await db.runAsync(`
    INSERT INTO vocabulary_topics (id, name, position)
    VALUES (?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM vocabulary_topics))
  `, random.id, trimmed);
  return { id: random.id, name: trimmed };
}

export async function createVocabularyTopic(db: SQLiteDatabase, name: string): Promise<VocabularyTopic> {
  let topic!: VocabularyTopic;
  await db.withExclusiveTransactionAsync(async transaction => {
    topic = await insertVocabularyTopic(transaction, name);
  });
  return topic;
}

export async function captureVocabularyCards(db: SQLiteDatabase, cards: CardText[]) {
  if (!cards.length || cards.some(({ term, definition }) => !term.trim() || !definition.trim())) {
    throw new Error('Enter a term and a definition for each card.');
  }
  await db.withExclusiveTransactionAsync(async transaction => {
    await insertVocabularyCards(transaction, newWordsTopicId, cards);
  });
}

export async function sortNewVocabularyCard(
  db: SQLiteDatabase, cardId: number, destination: { topicId: string } | { newTopicName: string },
) {
  await db.withExclusiveTransactionAsync(async transaction => {
    const topic = 'topicId' in destination
      ? await getVocabularyTopic(transaction, destination.topicId)
      : await insertVocabularyTopic(transaction, destination.newTopicName);
    if (!topic) throw new Error('This topic is no longer available.');
    const result = await transaction.runAsync(
      'UPDATE cards SET topic_id = ? WHERE id = ? AND topic_id = ?', topic.id, cardId, newWordsTopicId,
    );
    if (result.changes !== 1) throw new Error('This card is no longer in New Words.');
  });
}

export async function moveVocabularyTopic(db: SQLiteDatabase, id: string, direction: 'up' | 'down') {
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const catalog = await transaction.getAllAsync<{ id: string; position: number }>(
      'SELECT id, position FROM vocabulary_topics ORDER BY position, id',
    );
    const index = catalog.findIndex(topic => topic.id === id);
    if (index < 0) throw new Error('Topic not found.');
    const neighbor = catalog[index + (direction === 'up' ? -1 : 1)];
    if (!neighbor) return;
    await transaction.runAsync('UPDATE vocabulary_topics SET position = ? WHERE id = ?', neighbor.position, id);
    await transaction.runAsync('UPDATE vocabulary_topics SET position = ? WHERE id = ?', catalog[index].position, neighbor.id);
  });
}

export function listDueVocabularyCards(db: SQLiteDatabase, now = new Date()) {
  return db.getAllAsync<VocabularyCard>(`
    SELECT cards.id, cards.term, cards.definition, cards.topic_id AS topicId,
      reviews.due_on AS dueOn, reviews.level AS reviewLevel
    FROM vocabulary_reviews AS reviews JOIN cards ON cards.id = reviews.card_id
    WHERE reviews.due_on <= ? ORDER BY reviews.due_on, cards.id
  `, localReviewDay(now));
}

export function listQuickVocabularyCards(db: SQLiteDatabase, now = new Date()) {
  return db.getAllAsync<VocabularyCard>(`
    SELECT cards.id, cards.term, cards.definition, cards.topic_id AS topicId,
      reviews.due_on AS dueOn, reviews.level AS reviewLevel
    FROM vocabulary_reviews AS reviews JOIN cards ON cards.id = reviews.card_id
    LEFT JOIN vocabulary_reviewed_cards AS studied ON studied.card_id = cards.id AND studied.completed_on = ?
    WHERE reviews.due_on > ?
    ORDER BY studied.card_id IS NOT NULL, reviews.due_on, cards.id LIMIT 3
  `, localReviewDay(now), localReviewDay(now));
}

export async function countDueVocabularyCards(db: SQLiteDatabase, now = new Date()) {
  const result = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM vocabulary_reviews WHERE due_on <= ?', localReviewDay(now),
  );
  return result?.count ?? 0;
}

export async function markVocabularyCardLearned(db: SQLiteDatabase, cardId: number, now = new Date()) {
  const result = await db.runAsync(`
    INSERT OR IGNORE INTO vocabulary_reviews (card_id, due_on, level)
    SELECT id, ?, 0 FROM cards WHERE id = ?
  `, dueDateForLevel(now, 0), cardId);
  if (result.changes === 0 && !await getCard(db, cardId)) throw new Error('Card not found.');
}

async function recordCompletedReviewDay(db: SQLiteDatabase, kind: 'scheduled' | 'quick', day: string, cardIds: number[]) {
  await db.runAsync('INSERT OR IGNORE INTO vocabulary_review_days (completed_on, kind) VALUES (?, ?)', day, kind);
  const insert = await db.prepareAsync('INSERT OR IGNORE INTO vocabulary_reviewed_cards (completed_on, card_id) VALUES (?, ?)');
  try {
    for (const id of cardIds) await insert.executeAsync(day, id);
  } finally {
    await insert.finalizeAsync();
  }
}

async function saveVocabularyMistake(db: SQLiteDatabase, mistake: VocabularyMistake, now: Date) {
  const topic = await getVocabularyTopic(db, mistake.topicId);
  await recordStudyMistakes(db, [{
    id: mistake.id,
    kind: 'vocabulary',
    topic: topic?.name ?? null,
    difficulty: null,
    prompt: mistake.prompt,
    answer: mistake.answer,
    correction: mistake.correction,
    feedback: null,
  }], now);
}

export async function recordQuickVocabularyReview(
  db: SQLiteDatabase, cardId: number, correct: boolean, now = new Date(),
  completedCardIds?: number[], mistake?: VocabularyMistake,
) {
  await db.withExclusiveTransactionAsync(async transaction => {
    const review = await transaction.getFirstAsync<{ level: number; dueOn: string }>(
      'SELECT level, due_on AS dueOn FROM vocabulary_reviews WHERE card_id = ?', cardId,
    );
    if (!review) throw new Error('This card is no longer available.');
    if (!correct) {
      if (!mistake) throw new Error('A missed review requires a mistake record.');
      const inserted = await transaction.runAsync(
        'INSERT OR IGNORE INTO vocabulary_quick_misses (id, card_id) VALUES (?, ?)', mistake.id, cardId,
      );
      if (inserted.changes) {
        const level = nextReviewLevel(review.level, false);
        const shortenedDue = dueDateForLevel(now, level);
        const dueOn = review.dueOn < shortenedDue ? review.dueOn : shortenedDue;
        await transaction.runAsync('UPDATE vocabulary_reviews SET due_on = ?, level = ? WHERE card_id = ?', dueOn, level, cardId);
        await saveVocabularyMistake(transaction, mistake, now);
      }
    }
    if (completedCardIds?.length) {
      if (completedCardIds.length > 3 || new Set(completedCardIds).size !== completedCardIds.length) {
        throw new Error('Review at least one learned card.');
      }
      const placeholders = completedCardIds.map(() => '?').join(', ');
      const result = await transaction.getFirstAsync<{ count: number }>(
        `SELECT COUNT(*) AS count FROM vocabulary_reviews WHERE card_id IN (${placeholders})`, ...completedCardIds,
      );
      if (result?.count !== completedCardIds.length) throw new Error('Some cards are no longer available.');
      await recordCompletedReviewDay(transaction, 'quick', localReviewDay(now), completedCardIds);
    }
  });
}

export async function recordVocabularyReview(db: SQLiteDatabase, cardId: number, correct: boolean, now = new Date(), completedCardIds?: number[], mistake?: VocabularyMistake) {
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const review = await transaction.getFirstAsync<{ level: number }>(
      'SELECT level FROM vocabulary_reviews WHERE card_id = ? AND due_on <= ?', cardId, localReviewDay(now),
    );
    if (!review) throw new Error('This card is no longer due.');
    const level = nextReviewLevel(review.level, correct);
    await transaction.runAsync('UPDATE vocabulary_reviews SET due_on = ?, level = ? WHERE card_id = ?',
      dueDateForLevel(now, level), level, cardId);
    if (!correct && mistake) await saveVocabularyMistake(transaction, mistake, now);
    if (completedCardIds?.length) await recordCompletedReviewDay(transaction, 'scheduled', localReviewDay(now), completedCardIds);
  });
}

export async function deleteVocabularyCard(db: SQLiteDatabase, id: number) {
  await db.runAsync('DELETE FROM cards WHERE id = ?', id);
}

export async function updateVocabularyCard(db: SQLiteDatabase, original: SavedCard, card: CardText) {
  const term = card.term.trim();
  const definition = card.definition.trim();
  if (!term || !definition) throw new Error('Enter a term and a definition.');
  const result = await db.runAsync(`
    UPDATE cards SET term = ?, definition = ? WHERE id = ? AND term = ? AND definition = ?
  `, term, definition, original.id, original.term, original.definition);
  if (!result.changes) throw new Error('This card changed. Reopen it and try again.');
}

export function listCards(db: SQLiteDatabase, topicId: string) {
  return db.getAllAsync<SavedCard>(
    'SELECT id, term, definition FROM cards WHERE topic_id = ? ORDER BY id',
    topicId,
  );
}

export function listTopicCounts(db: SQLiteDatabase) {
  return db.getAllAsync<{ topicId: string; count: number }>(
    'SELECT topic_id AS topicId, COUNT(*) AS count FROM cards GROUP BY topic_id',
  );
}

export function getCard(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<SavedCard & { topicId: string; topicName: string | null; dueOn: string | null; example: string | null }>(`
    SELECT cards.id, cards.term, cards.definition, cards.topic_id AS topicId,
      topics.name AS topicName, reviews.due_on AS dueOn, examples.example
    FROM cards
    LEFT JOIN vocabulary_topics AS topics ON topics.id = cards.topic_id
    LEFT JOIN vocabulary_reviews AS reviews ON reviews.card_id = cards.id
    LEFT JOIN vocabulary_card_examples AS examples ON examples.card_id = cards.id
    WHERE cards.id = ?
  `,
    id,
  );
}

async function insertVocabularyCards(db: SQLiteDatabase, topicId: string, cards: CardText[]) {
  const insert = await db.prepareAsync('INSERT INTO cards (topic_id, term, definition) VALUES (?, ?, ?)');
  try {
    for (const { term, definition } of cards) await insert.executeAsync(topicId, term, definition);
  } finally {
    await insert.finalizeAsync();
  }
}

export async function saveImport(
  db: SQLiteDatabase,
  topicId: string,
  snapshot: SavedCard[],
  cards: CardText[],
  removals: number[],
) {
  await db.withExclusiveTransactionAsync(async (transaction) => {
    const current = await listCards(transaction, topicId);
    const isCurrent = current.length === snapshot.length && current.every((card, index) => {
      const previous = snapshot[index];
      return card.id === previous.id && card.term === previous.term && card.definition === previous.definition;
    });
    if (!isCurrent) throw new Error('The topic changed while the import was open.');

    if (removals.length > 0) {
      const remove = await transaction.prepareAsync('DELETE FROM cards WHERE id = ? AND topic_id = ?');
      try {
        for (const id of removals) await remove.executeAsync(id, topicId);
      } finally {
        await remove.finalizeAsync();
      }
    }

    if (cards.length > 0) await insertVocabularyCards(transaction, topicId, cards);
  });
}
