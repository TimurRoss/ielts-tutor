import { makeGrammarQuestion, type GrammarExercise } from '../src/grammar';
import { mixGrammarReview, nextGrammarReview, selectGrammarReviewQuestions, type GrammarReviewBatch } from '../src/grammar-review';

function question(id: string): GrammarExercise {
  return { id, prompt: id, answer: 'yes', explanation: 'Explanation' };
}

function batch(topicId: string, count: number): GrammarReviewBatch {
  return {
    topic: { topicId, difficulty: 'medium', dueOn: '2026-12-31', step: 0 }, title: topicId,
    questions: Array.from({ length: count }, (_, index) => ({
      type: 'grammar', exercise: makeGrammarQuestion(question(`${topicId}-${index}`), topicId, 'medium'),
    })),
  };
}

test('interleaves due topics and preserves all questions when some topics include an extra translation', () => {
  const items = mixGrammarReview([batch('tenses', 3), batch('conditionals', 2)], () => 0.99);
  expect(items.map(item => item.batch.topic.topicId)).toEqual(['tenses', 'conditionals', 'tenses', 'conditionals', 'tenses']);
  expect(new Set(items.map(item => item.question.exercise.id)).size).toBe(5);
});

test('revisits still-missed questions before taking new ones from the scheduled pair', () => {
  const main = ['test-1', 'test-2'].map(question);
  const followUps = ['review-1', 'review-2', 'review-3', 'review-4'].map(question);
  expect(selectGrammarReviewQuestions(1, main, followUps, ['missing', 'test-2', 'test-2']).map(item => item.id))
    .toEqual(['test-2', 'review-3']);
  expect(selectGrammarReviewQuestions(2, main, followUps, []).map(item => item.id)).toEqual(['review-1', 'review-2']);
});

test('keeps the current review step after a miss and schedules it tomorrow', () => {
  const date = new Date(2026, 11, 31, 23);
  expect(nextGrammarReview(2, false, date)).toEqual({ step: 2, dueOn: '2027-01-01' });
  expect(nextGrammarReview(2, true, date)).toEqual({ step: 3, dueOn: '2027-01-14' });
  expect(nextGrammarReview(20, true, date)).toEqual({ step: 21, dueOn: '2027-03-31' });
});
