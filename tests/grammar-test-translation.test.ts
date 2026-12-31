import { earnsTranslationPoint, grammarTestTranslationSlot, hasAllGrammarTestAnswers } from '../src/grammar-test-translation';
import type { Difficulty, GrammarExercise } from '../src/grammar';
import type { TranslationExercise, TranslationResult } from '../src/arena';

const topics: [string, Difficulty, Record<Difficulty, GrammarExercise[]>, Record<Difficulty, TranslationExercise[]>][] = [
  ['present-perfect-vs-past-simple', 'medium', require('../lessons/present-perfect-vs-past-simple/exercises.json'),
    require('../lessons/present-perfect-vs-past-simple/translation-exercises.json')],
  ['conditionals', 'hard', require('../lessons/conditionals/exercises.json'), require('../lessons/conditionals/translation-exercises.json')],
  ['relative-clauses', 'hard', require('../lessons/relative-clauses/exercises.json'), require('../lessons/relative-clauses/translation-exercises.json')],
];

test('each pilot uses one registered translation in place of one existing question', () => {
  for (const [topic, difficulty, main, translations] of topics) {
    const slot = grammarTestTranslationSlot(topic, difficulty)!;
    const expected = main[difficulty].map(exercise => exercise.id);
    const withTranslation = expected.map(id => id === slot.offlineId ? slot.translationId : id);
    expect(expected).toContain(slot.offlineId);
    expect(expected).not.toContain(slot.translationId);
    expect(translations[difficulty].map(exercise => exercise.id)).toContain(slot.translationId);
    expect(hasAllGrammarTestAnswers(expected, expected, slot)).toBe(true);
    expect(hasAllGrammarTestAnswers(expected, withTranslation, slot)).toBe(true);
    expect(hasAllGrammarTestAnswers(expected, withTranslation)).toBe(false);
    expect(hasAllGrammarTestAnswers(expected, expected.filter(id => id !== slot.offlineId), slot)).toBe(false);
    expect(hasAllGrammarTestAnswers(expected, [...withTranslation, slot.offlineId], slot)).toBe(false);
    expect(grammarTestTranslationSlot(topic, difficulty === 'medium' ? 'hard' : 'medium')).toBeUndefined();
  }
});

test('credit depends on meaning and the target grammar, and permits minor English issues', () => {
  const result: TranslationResult = { meaning: 'met', grammar: 'met', english: 'minor issues', vocabulary: 'natural', feedback: '', correction: '' };
  expect(earnsTranslationPoint(result)).toBe(true);
  expect(earnsTranslationPoint({ ...result, meaning: 'partial' })).toBe(false);
  expect(earnsTranslationPoint({ ...result, grammar: 'missed' })).toBe(false);
  expect(earnsTranslationPoint({ ...result, english: 'major issues' })).toBe(false);
});
