import type { SQLiteDatabase } from 'expo-sqlite';
import { termKey, type SavedCard } from './card-import';
import { localReviewDay } from './review';
import { topics } from './topics';
import { getVocabularyTopic, listCards } from './vocabulary-db';

export type SuggestedWord = { term: string; definition: string; example: string };

const bundledWords: Record<string, SuggestedWord[]> = require('../lessons/suggested-words.json');
export const suggestedBatchSize = 5;

export function hasSuggestedWords(topicId: string) {
  return topics.some(topic => topic.id === topicId) && Boolean(bundledWords[topicId]?.length);
}

function availableWords(words: SuggestedWord[], saved: SavedCard[]) {
  const known = new Set(saved.map(card => termKey(card.term)));
  return words.filter(word => {
    const key = termKey(word.term);
    if (known.has(key)) return false;
    known.add(key);
    return true;
  });
}

export async function loadSuggestedWords(db: SQLiteDatabase, topicId: string) {
  if (!hasSuggestedWords(topicId)) return null;
  const [topic, saved] = await Promise.all([getVocabularyTopic(db, topicId), listCards(db, topicId)]);
  if (!topic) return null;
  const available = availableWords(bundledWords[topicId], saved);
  return { topic, availableCount: available.length, words: available.slice(0, suggestedBatchSize) };
}

export async function saveSuggestedWords(db: SQLiteDatabase, topicId: string, words: SuggestedWord[], now = new Date()) {
  if (!hasSuggestedWords(topicId) || words.length !== suggestedBatchSize || availableWords(words, []).length !== suggestedBatchSize) {
    throw new Error('Choose five unique suggested words.');
  }
  await db.withExclusiveTransactionAsync(async transaction => {
    if (!await getVocabularyTopic(transaction, topicId)) throw new Error('This topic is no longer available.');
    const saved = await listCards(transaction, topicId);
    if (availableWords(words, saved).length !== suggestedBatchSize) {
      throw new Error('Some words are already in this topic. Reload the suggestions to continue.');
    }
    const dueOn = localReviewDay(now, 1);
    for (const word of words) {
      const card = await transaction.runAsync('INSERT INTO cards (topic_id, term, definition) VALUES (?, ?, ?)',
        topicId, word.term, word.definition);
      await transaction.runAsync('INSERT INTO vocabulary_card_examples (card_id, example) VALUES (?, ?)',
        card.lastInsertRowId, word.example);
      await transaction.runAsync('INSERT INTO vocabulary_reviews (card_id, due_on, level) VALUES (?, ?, 0)',
        card.lastInsertRowId, dueOn);
    }
  });
}
