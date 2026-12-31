import type { SQLiteDatabase } from 'expo-sqlite';
import { getGrammarLesson, grammarLessons } from './grammar-content';
import type { MistakeKind, StudyMistake } from './mistakes-db';

type MistakeRow = StudyMistake & { topicId: string | null; exerciseId: string | null };

const pageSize = 25;
const translationIds = [...new Set(grammarLessons.flatMap(lesson =>
  Object.values(lesson.translations ?? {}).flatMap(exercises => exercises.map(exercise => exercise.id))))];

function resolveMistake(row: MistakeRow): StudyMistake {
  if (!row.topicId) return row;
  const lesson = getGrammarLesson(row.topicId);
  const topic = lesson?.title ?? 'Grammar practice';
  for (const difficulty of ['medium', 'hard'] as const) {
    const translation = lesson?.translations?.[difficulty].find(exercise => exercise.id === row.exerciseId);
    if (translation) return { ...row, topic, difficulty, prompt: translation.source, correction: translation.references[0] ?? null };
    const question = lesson && [...lesson.exercises[difficulty], ...lesson.reviewExercises[difficulty]]
      .find(exercise => exercise.id === row.exerciseId);
    if (question) return { ...row, topic, difficulty, prompt: question.prompt, correction: question.answer, feedback: question.explanation };
  }
  return { ...row, topic, prompt: 'Question no longer available.' };
}

export async function listStudyMistakes(db: SQLiteDatabase, kind: MistakeKind | 'all', page: number) {
  const translationParameters = translationIds.length ? translationIds.map(() => '?').join(', ') : 'NULL';
  const rows = await db.getAllAsync<MistakeRow>(`
    WITH mistakes AS (
      SELECT id, occurred_on AS day, recorded_at AS recordedAt, rowid AS sequence,
        kind, topic, difficulty, prompt, answer, correction, feedback, NULL AS topicId, NULL AS exerciseId
      FROM study_mistakes
      UNION ALL
      SELECT 'grammar:' || g.session_sequence || ':' || g.topic_id || ':' || g.exercise_id,
        s.completed_on, '', g.session_sequence,
        CASE WHEN g.exercise_id IN (${translationParameters}) THEN 'translation' ELSE 'grammar' END,
        NULL, s.difficulty, '', NULL, NULL, NULL, g.topic_id, g.exercise_id
      FROM grammar_answers AS g JOIN grammar_sessions AS s ON s.sequence = g.session_sequence
      WHERE g.correct = 0
        AND g.session_sequence > COALESCE((SELECT cleared_grammar_sequence FROM mistake_history_state WHERE id = 1), 0)
        AND NOT EXISTS (
          SELECT 1 FROM study_mistakes AS stored
          WHERE stored.id = 'grammar:' || g.session_sequence || ':' || g.topic_id || ':' || g.exercise_id
        )
    )
    SELECT id, day, kind, topic, difficulty, prompt, answer, correction, feedback, topicId, exerciseId
    FROM mistakes WHERE (? = 'all' OR kind = ?)
    ORDER BY day DESC, recordedAt DESC, sequence DESC, id DESC LIMIT ? OFFSET ?
  `, ...translationIds, kind, kind, pageSize + 1, pageSize * page);
  return { items: rows.slice(0, pageSize).map(resolveMistake), hasOlder: rows.length > pageSize };
}
