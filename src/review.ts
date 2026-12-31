export const reviewIntervals = [1, 3, 7, 14, 30, 60, 90] as const;

export type ReviewMode = 'flip' | 'written';
export type ReviewDirection = 'term-first' | 'meaning-first' | 'mixed';
export type AnswerMode = 'strict' | 'lenient';
export type VocabularyReviewSettings = { mode: ReviewMode; direction: ReviewDirection; answerMode: AnswerMode };

export const defaultVocabularyReviewSettings: VocabularyReviewSettings = {
  mode: 'flip', direction: 'term-first', answerMode: 'lenient',
};

export function localReviewDay(date: Date, daysAhead = 0) {
  const day = new Date(date.getTime());
  day.setDate(day.getDate() + daysAhead);
  return [day.getFullYear(), String(day.getMonth() + 1).padStart(2, '0'), String(day.getDate()).padStart(2, '0')].join('-');
}

export function nextReviewLevel(level: number, correct: boolean) {
  return correct ? Math.min(level + 1, reviewIntervals.length - 1) : Math.max(level - 1, 0);
}

export function dueDateForLevel(now: Date, level: number) {
  return localReviewDay(now, reviewIntervals[level]);
}

function normalizeAnswer(value: string) {
  return value.normalize('NFC').trim().replace(/\s+/gu, ' ');
}

function normalizeLenient(value: string) {
  return normalizeAnswer(value).toLocaleLowerCase('en').replace(/[‘’]/gu, "'").replace(/[.!?]+$/u, '').trimEnd();
}

function isOneEditApart(answer: string, expected: string) {
  if (Math.abs(answer.length - expected.length) > 1) return false;
  const [shorter, longer] = answer.length <= expected.length ? [answer, expected] : [expected, answer];
  let first = 0;
  while (first < shorter.length && shorter[first] === longer[first]) first += 1;
  if (shorter.length !== longer.length) return shorter.slice(first) === longer.slice(first + 1);
  if (shorter.slice(first + 1) === longer.slice(first + 1)) return true;
  return shorter[first] === longer[first + 1] && shorter[first + 1] === longer[first] &&
    shorter.slice(first + 2) === longer.slice(first + 2);
}

export function isWrittenAnswerCorrect(answer: string, expected: string, mode: 'strict' | 'lenient') {
  if (mode === 'strict') return normalizeAnswer(answer) === normalizeAnswer(expected);
  const guess = normalizeLenient(answer);
  const term = normalizeLenient(expected);
  if (guess === term) return true;
  if (!/^[a-z]{5,}$/u.test(term) || !/^[a-z]+$/u.test(guess)) return false;
  return isOneEditApart(guess, term);
}
