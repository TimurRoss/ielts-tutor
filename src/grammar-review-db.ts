import type { SQLiteDatabase } from 'expo-sqlite';
import { makeGrammarQuestion } from './grammar';
import { getGrammarLesson } from './grammar-content';
import { insertGrammarSession, type GrammarSessionAnswer } from './grammar-db';
import { nextGrammarReview, selectGrammarReviewQuestions, type DueGrammarTopic, type GrammarReviewBatch,
  type GrammarReviewQuestion } from './grammar-review';
import { localReviewDay } from './review';

export async function loadDueGrammarReview(db: SQLiteDatabase, includeTranslations: boolean, now = new Date()) {
  const today = localReviewDay(now);
  const due = await db.getAllAsync<DueGrammarTopic>(`
    SELECT topic_id AS topicId, difficulty, due_on AS dueOn, step FROM grammar_follow_ups
    WHERE due_on <= ? ORDER BY due_on, topic_id
  `, today);
  if (!due.length) return [];

  const missed = await db.getAllAsync<{ topicId: string; exerciseId: string }>(`
    WITH answers AS (
      SELECT a.topic_id AS topicId, a.exercise_id AS exerciseId, a.correct, a.session_sequence AS sequence,
        ROW_NUMBER() OVER (PARTITION BY a.topic_id, a.exercise_id ORDER BY a.session_sequence DESC) AS latest,
        SUM(1 - a.correct) OVER (PARTITION BY a.topic_id, a.exercise_id) AS misses
      FROM grammar_answers AS a JOIN grammar_follow_ups AS f ON f.topic_id = a.topic_id
      WHERE f.due_on <= ?
    )
    SELECT topicId, exerciseId FROM answers WHERE latest = 1 AND correct = 0 ORDER BY misses DESC, sequence DESC
  `, today);
  const missedByTopic = new Map<string, string[]>();
  for (const { topicId, exerciseId } of missed) {
    const ids = missedByTopic.get(topicId);
    if (ids) ids.push(exerciseId);
    else missedByTopic.set(topicId, [exerciseId]);
  }

  return due.flatMap((topic): GrammarReviewBatch[] => {
    const { topicId, difficulty, step } = topic;
    const lesson = getGrammarLesson(topicId);
    if (!lesson) return [];
    const missedIds = missedByTopic.get(topicId) ?? [];
    const questions: GrammarReviewQuestion[] = selectGrammarReviewQuestions(step,
      lesson.exercises[difficulty], lesson.reviewExercises[difficulty], missedIds)
      .map(exercise => ({ type: 'grammar', exercise: makeGrammarQuestion(exercise, topicId, difficulty) }));
    const translations = lesson.translations?.[difficulty];
    if (includeTranslations && translations?.length) {
      const byId = new Map(translations.map(exercise => [exercise.id, exercise]));
      const missedTranslation = missedIds.map(id => byId.get(id)).find(exercise => exercise !== undefined);
      questions.push({ type: 'translation', exercise: missedTranslation ?? translations[step % translations.length] });
    }
    return questions.length ? [{ topic, title: lesson.title, questions }] : [];
  });
}

export async function saveGrammarReview(db: SQLiteDatabase, id: string, batch: GrammarReviewBatch,
  answers: GrammarSessionAnswer[], now = new Date()) {
  const { topicId, difficulty, dueOn, step } = batch.topic;
  const answeredIds = new Set(answers.map(answer => answer.exerciseId));
  if (!batch.questions.length || answers.length !== batch.questions.length || answeredIds.size !== answers.length
    || answers.some(answer => answer.topicId !== topicId)
    || batch.questions.some(question => !answeredIds.has(question.exercise.id))) {
    throw new Error('Complete every question for this topic before saving.');
  }
  const next = nextGrammarReview(step, answers.every(answer => answer.correct), now);
  let saved = false;
  await db.withExclusiveTransactionAsync(async transaction => {
    if (await transaction.getFirstAsync('SELECT 1 FROM grammar_sessions WHERE id = ?', id)) {
      saved = true;
      return;
    }
    const update = await transaction.runAsync(`
      UPDATE grammar_follow_ups SET step = ?, due_on = ?
      WHERE topic_id = ? AND step = ? AND due_on = ? AND difficulty = ? AND due_on <= ?
    `, next.step, next.dueOn, topicId, step, dueOn, difficulty, localReviewDay(now));
    if (!update.changes) return;
    await insertGrammarSession(transaction, { id, topicId, difficulty, kind: 'follow-up', answers, mastered: false, passMark: null }, now);
    saved = true;
  });
  return saved;
}
