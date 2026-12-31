import type { TranslationExercise, TranslationResult } from './arena';

export const minTranslationQuestions = 3;
export const maxTranslationQuestions = 10;
export const defaultTranslationQuestionCount = 5;

export type TranslationPracticeHints = {
  showTarget: boolean;
  showHint: boolean;
};

export function selectTranslationQuestions(exercises: TranslationExercise[], count: number) {
  const shuffled = [...exercises];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled.slice(0, count);
}

const taskPoints = { met: 2, partial: 1, missed: 0 } as const;
const languagePoints = { natural: 2, 'minor issues': 1, 'major issues': 0 } as const;
export const translationPointsPerAnswer = 8;

export function scoreTranslation(result: TranslationResult) {
  const meaning = taskPoints[result.meaning];
  const grammar = taskPoints[result.grammar];
  const english = languagePoints[result.english];
  const vocabulary = languagePoints[result.vocabulary];
  return { meaning, grammar, english, vocabulary, total: meaning + grammar + english + vocabulary };
}
