import type { TranslationExercise } from './arena';
import type { Difficulty, GrammarExercise, GrammarQuestion } from './grammar';
import { localReviewDay } from './review';

export const grammarReviewIntervals = [1, 3, 7, 14, 30, 60, 90];
const grammarQuestionsPerTopic = 2;

export type DueGrammarTopic = { topicId: string; difficulty: Difficulty; dueOn: string; step: number };
export type GrammarReviewQuestion =
  | { type: 'grammar'; exercise: GrammarQuestion }
  | { type: 'translation'; exercise: TranslationExercise };
export type GrammarReviewBatch = { topic: DueGrammarTopic; title: string; questions: GrammarReviewQuestion[] };
export type GrammarReviewItem = { batch: GrammarReviewBatch; question: GrammarReviewQuestion };

export function nextGrammarReview(step: number, correct: boolean, now: Date) {
  const nextStep = correct ? step + 1 : step;
  const interval = correct ? grammarReviewIntervals[Math.min(nextStep, grammarReviewIntervals.length - 1)] : 1;
  return { step: nextStep, dueOn: localReviewDay(now, interval) };
}

export function selectGrammarReviewQuestions(step: number, main: GrammarExercise[], followUps: GrammarExercise[], missed: string[]) {
  const byId = new Map([...main, ...followUps].map(exercise => [exercise.id, exercise]));
  const offset = (step * grammarQuestionsPerTopic) % Math.max(1, followUps.length);
  const rotated = [...followUps.slice(offset), ...followUps.slice(0, offset)];
  const selected = [...new Set([...missed, ...rotated.map(exercise => exercise.id)])]
    .flatMap(id => {
      const exercise = byId.get(id);
      return exercise ? [exercise] : [];
    });
  return selected.slice(0, grammarQuestionsPerTopic);
}

function shuffled<T>(items: T[], random: () => number) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function mixGrammarReview(batches: GrammarReviewBatch[], random = Math.random): GrammarReviewItem[] {
  const queue = shuffled(batches, random).map(batch => ({ batch, questions: shuffled(batch.questions, random) }));
  const longest = Math.max(0, ...queue.map(entry => entry.questions.length));
  const items: GrammarReviewItem[] = [];
  for (let round = 0; round < longest; round += 1) {
    for (const { batch, questions } of queue) {
      if (questions[round]) items.push({ batch, question: questions[round] });
    }
  }
  return items;
}
