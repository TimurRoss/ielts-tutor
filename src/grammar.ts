export type Difficulty = 'medium' | 'hard';

export type GrammarExercise = {
  id: string;
  prompt: string;
  cue?: string;
  answer: string;
  explanation: string;
  options?: string[];
  alternatives?: string[];
};

export type GrammarQuestion = GrammarExercise & { topicId: string; difficulty: Difficulty };
export type GrammarAnswer = { topicId: string; exerciseId: string; correct: boolean };

export const grammarDifficulties: Difficulty[] = ['medium', 'hard'];

export function makeGrammarQuestion(exercise: GrammarExercise, topicId: string, difficulty: Difficulty): GrammarQuestion {
  const options = exercise.options?.slice();
  if (options) {
    for (let index = options.length - 1; index > 0; index -= 1) {
      const other = Math.floor(Math.random() * (index + 1));
      [options[index], options[other]] = [options[other], options[index]];
    }
  }
  return { ...exercise, options, topicId, difficulty };
}

function normalizeAnswer(input: string) {
  return input.normalize('NFC').trim().replace(/[‘’]/gu, "'").replace(/\s+/gu, ' ').toLowerCase();
}

export function gradeGrammarAnswer(question: GrammarExercise, answer: string) {
  if (question.options) return question.answer === answer;
  return [question.answer, ...(question.alternatives ?? [])].some(value => normalizeAnswer(value) === normalizeAnswer(answer));
}

export const defaultGrammarPassMarks: Record<Difficulty, number> = { medium: 70, hard: 80 };

export function parseGrammarPassMark(value: string) {
  if (!/^\d{1,3}$/.test(value.trim())) return null;
  const mark = Number(value);
  return mark >= 1 && mark <= 100 ? mark : null;
}

export function summarizeGrammarTest(correct: number, total: number, passMark: number) {
  const minimumCorrect = Math.ceil(total * passMark / 100);
  return {
    percent: total > 0 ? Math.floor(correct * 100 / total) : 0,
    minimumCorrect,
    passed: total > 0 && correct >= minimumCorrect,
  };
}

export function splitGrammarLesson(markdown: string, difficulty: Difficulty) {
  const theory: string[] = [];
  const examples: string[] = [];
  let page: string[] = [];
  let hard = false;
  let inExamples = false;
  let code = false;

  function finishPage() {
    const content = page.join('\n').trim();
    if (content) theory.push(content);
    page = [];
  }

  const lines = markdown.replace(/\r\n/g, '\n').trimStart().split('\n');
  if (/^#\s/.test(lines[0])) lines.shift();
  for (const line of lines) {
    const marker = line.trim();
    if (!code && marker === '<!-- hard -->') { hard = true; continue; }
    if (!code && marker === '<!-- /hard -->') { hard = false; continue; }
    if (marker.startsWith('```')) code = !code;
    if (hard && difficulty === 'medium') continue;
    if (!code && marker === '## Apply it in IELTS' && !inExamples) {
      finishPage();
      inExamples = true;
    }
    if (!code && marker === '<!-- page -->') {
      if (!inExamples) finishPage();
      continue;
    }
    (inExamples ? examples : page).push(line);
  }
  finishPage();
  return { theory: theory.length ? theory : [''], examples: examples.join('\n').trim() };
}
