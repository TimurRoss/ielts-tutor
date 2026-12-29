import { gradeGrammarAnswer, grammarDifficulties, type Difficulty, type GrammarExercise } from '../src/grammar';

const bundles: Record<Difficulty, GrammarExercise[]>[][] = [
  [require('../lessons/present-perfect-vs-past-simple/exercises.json'), require('../lessons/present-perfect-vs-past-simple/review-exercises.json')],
  [require('../lessons/conditionals/exercises.json'), require('../lessons/conditionals/review-exercises.json')],
  [require('../lessons/relative-clauses/exercises.json'), require('../lessons/relative-clauses/review-exercises.json')],
];

const gap = {
  id: 'verb-form', prompt: 'The train ___ yet.', answer: 'has not left',
  alternatives: ["hasn't left"], explanation: 'Yet refers to the period up to the present.',
};

test('grades constrained gaps with case, spacing and apostrophe normalization', () => {
  expect(gradeGrammarAnswer(gap, ' Has  Not left ')).toBe(true);
  expect(gradeGrammarAnswer(gap, 'Hasn’t left')).toBe(true);
  expect(gradeGrammarAnswer(gap, 'has left')).toBe(false);
  expect(gradeGrammarAnswer(gap, '  ')).toBe(false);
});

test('matches a selected option exactly', () => {
  const question = { ...gap, options: ['has not left', 'left', 'leaves'] };
  expect(gradeGrammarAnswer(question, 'has not left')).toBe(true);
  expect(gradeGrammarAnswer(question, 'left')).toBe(false);
});

test('every bundled topic has independent exercises at both difficulties', () => {
  for (const [main, followUp] of bundles) {
    const ids = new Set<string>();
    for (const level of grammarDifficulties) {
      expect(main[level].length).toBeGreaterThanOrEqual(6);
      expect(followUp[level].length).toBeGreaterThanOrEqual(6);
      for (const question of [...main[level], ...followUp[level]]) {
        expect(ids.has(question.id)).toBe(false);
        ids.add(question.id);
        for (const field of [question.prompt, question.answer, question.explanation]) expect(field.trim()).not.toBe('');
        if (question.options) {
          expect(new Set(question.options).size).toBe(question.options.length);
          expect(question.options).toContain(question.answer);
        }
      }
    }
  }
});
