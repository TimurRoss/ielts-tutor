import type { TranslationResult } from './arena';
import type { Difficulty } from './grammar';

const pilot: Record<string, Partial<Record<Difficulty, { offlineId: string; translationId: string }>>> = {
  'present-perfect-vs-past-simple': { medium: { offlineId: 'tense-m4', translationId: 'tense-tm2' } },
  conditionals: { hard: { offlineId: 'cond-h6', translationId: 'conditionals-th2' } },
  'relative-clauses': { hard: { offlineId: 'rel-h13', translationId: 'relative-th2' } },
};

export function grammarTestTranslationSlot(topicId: string, difficulty: Difficulty) {
  return pilot[topicId]?.[difficulty];
}

export function earnsTranslationPoint(result: TranslationResult) {
  return result.meaning === 'met' && result.grammar === 'met' && result.english !== 'major issues';
}

export function hasAllGrammarTestAnswers(expectedIds: string[], submittedIds: string[],
  alternative?: { offlineId: string; translationId: string }) {
  const submitted = new Set(submittedIds);
  return expectedIds.length > 0 && submittedIds.length === expectedIds.length && submitted.size === submittedIds.length
    && expectedIds.every(id => submitted.has(id) || (id === alternative?.offlineId && submitted.has(alternative.translationId)));
}
