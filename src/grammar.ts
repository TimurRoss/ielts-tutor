export type Difficulty = 'medium' | 'hard';
export type SessionKind = 'lesson' | 'follow-up';

export type GrammarExercise = {
  id: string;
  prompt: string;
  cue?: string;
  answer: string;
  explanation: string;
  options?: string[];
  alternatives?: string[];
};

export type GrammarQuestion = GrammarExercise & { topicId: string };
export type GrammarAnswer = { topicId: string; exerciseId: string; correct: boolean };

export const grammarDifficulties: Difficulty[] = ['medium', 'hard'];
export const followUpIntervals = [1, 3, 7];
export const repeatMistakeCount = 3;
export const repeatSessionCount = 2;

function normalizeAnswer(input: string) {
  return input.normalize('NFC').trim().replace(/[‘’]/gu, "'").replace(/\s+/gu, ' ').toLowerCase();
}

export function gradeGrammarAnswer(question: GrammarExercise, answer: string) {
  if (question.options) return question.answer === answer;
  return [question.answer, ...(question.alternatives ?? [])].some(value => normalizeAnswer(value) === normalizeAnswer(answer));
}
