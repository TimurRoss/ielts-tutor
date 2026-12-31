import { gradeGrammarAnswer, grammarDifficulties, parseGrammarPassMark, splitGrammarLesson, summarizeGrammarTest, type Difficulty, type GrammarExercise } from '../src/grammar';

const bundles: Record<Difficulty, GrammarExercise[]>[][] = [
  [require('../lessons/present-perfect-vs-past-simple/exercises.json'), require('../lessons/present-perfect-vs-past-simple/review-exercises.json')],
  [require('../lessons/conditionals/exercises.json'), require('../lessons/conditionals/review-exercises.json')],
  [require('../lessons/relative-clauses/exercises.json'), require('../lessons/relative-clauses/review-exercises.json')],
  [require('../lessons/past-narrative-and-habits/exercises.json'), require('../lessons/past-narrative-and-habits/review-exercises.json')],
  [require('../lessons/future-forms/exercises.json'), require('../lessons/future-forms/review-exercises.json')],
  [require('../lessons/modals/exercises.json'), require('../lessons/modals/review-exercises.json')],
  [require('../lessons/passives/exercises.json'), require('../lessons/passives/review-exercises.json')],
  [require('../lessons/reported-speech/exercises.json'), require('../lessons/reported-speech/review-exercises.json')],
  [require('../lessons/comparison-and-contrast/exercises.json'), require('../lessons/comparison-and-contrast/review-exercises.json')],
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
  const ids = new Set<string>();
  for (const [main, followUp] of bundles) {
    for (const level of grammarDifficulties) {
      expect(main[level].length).toBeGreaterThanOrEqual(15);
      expect(main[level].length).toBeLessThanOrEqual(30);
      expect(followUp[level].length).toBe(6);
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


test('keeps Examples separate and hides a Hard-only theory page in Medium', () => {
  const text = '# Title\r\n\r\n## Main\r\nText\r\n<!-- page -->\r\n## Key points\r\nMore\r\n<!-- hard -->\r\n<!-- page -->\r\n## Extra\r\nDetail\r\n<!-- /hard -->\r\n## Apply it in IELTS\r\nShared';
  expect(splitGrammarLesson(text, 'medium')).toEqual({ theory: ['## Main\nText', '## Key points\nMore'], examples: '## Apply it in IELTS\nShared' });
  expect(splitGrammarLesson(text, 'hard').theory).toHaveLength(3);
  expect(splitGrammarLesson('# Title\n\nOne page', 'medium')).toEqual({ theory: ['One page'], examples: '' });
});

test('checks the exact pass mark before displaying a whole percentage', () => {
  expect(summarizeGrammarTest(10, 15, 70)).toEqual({ percent: 66, minimumCorrect: 11, passed: false });
  expect(summarizeGrammarTest(11, 15, 70).passed).toBe(true);
  expect(summarizeGrammarTest(12, 15, 80).passed).toBe(true);
  expect(summarizeGrammarTest(1, 3, 34).passed).toBe(false);
  expect(parseGrammarPassMark('100')).toBe(100);
  expect(parseGrammarPassMark('0')).toBeNull();
  expect(parseGrammarPassMark('70.5')).toBeNull();
});
