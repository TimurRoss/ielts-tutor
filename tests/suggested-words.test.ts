import { termKey } from '../src/card-import';
import { suggestedBatchSize, type SuggestedWord } from '../src/suggested-words';
import { topics } from '../src/topics';

const bundled: Record<string, SuggestedWord[]> = require('../lessons/suggested-words.json');

test('each built-in topic ships at least two unique, complete five-word lessons', () => {
  expect(Object.keys(bundled).sort()).toEqual(topics.map(topic => topic.id).sort());
  for (const words of Object.values(bundled)) {
    expect(words.length).toBeGreaterThanOrEqual(suggestedBatchSize * 2);
    expect(new Set(words.map(word => termKey(word.term))).size).toBe(words.length);
    for (const word of words) expect([word.term, word.definition, word.example].every(value => value.trim())).toBe(true);
  }
});
