import type { SQLiteDatabase } from 'expo-sqlite';
import type { CardText, SavedCard } from './card-import';

export async function initializeVocabulary(db: SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      topic_id TEXT NOT NULL,
      term TEXT NOT NULL,
      definition TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS cards_topic_id ON cards (topic_id, id);
  `);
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
  return db.getFirstAsync<SavedCard & { topicId: string }>(
    'SELECT id, term, definition, topic_id AS topicId FROM cards WHERE id = ?',
    id,
  );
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

    if (cards.length > 0) {
      const insert = await transaction.prepareAsync('INSERT INTO cards (topic_id, term, definition) VALUES (?, ?, ?)');
      try {
        for (const { term, definition } of cards) await insert.executeAsync(topicId, term, definition);
      } finally {
        await insert.finalizeAsync();
      }
    }
  });
}
