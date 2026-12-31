import type { SQLiteDatabase } from 'expo-sqlite';
import { getGrammarLesson, grammarLessons } from './grammar-content';
import { defaultGrammarPassMarks, followUpIntervals, summarizeGrammarTest, repeatMistakeCount, repeatSessionCount, type Difficulty, type GrammarAnswer, type GrammarExercise, type GrammarQuestion, type SessionKind } from './grammar';
import { grammarTestTranslationSlot, hasAllGrammarTestAnswers } from './grammar-test-translation';
import { recordStudyMistakes, type MistakeDetails } from './mistakes-db';
import { localReviewDay } from './review';

export type GrammarTopicStatus = {
  id: string;
  title: string;
  summary: string;
  mediumDone: boolean;
  hardDone: boolean;
  reviewDueOn: string | null;
  reviewDifficulty: Difficulty | null;
  recommended: boolean;
  available: boolean;
};

export type GrammarSessionAnswer = GrammarAnswer & { mistake?: MistakeDetails };

type GrammarResult = {
  id: string;
  topicId: string;
  difficulty: Difficulty;
  kind: SessionKind;
  answers: GrammarSessionAnswer[];
  passMark?: number;
};

export async function initializeGrammar(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS grammar_syllabus (
      topic_id TEXT PRIMARY KEY NOT NULL,
      position INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS grammar_sessions (
      sequence INTEGER PRIMARY KEY AUTOINCREMENT,
      id TEXT NOT NULL UNIQUE,
      topic_id TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      kind TEXT NOT NULL,
      completed_on TEXT NOT NULL,
      mastered INTEGER NOT NULL,
      pass_mark INTEGER
    );
    CREATE INDEX IF NOT EXISTS grammar_sessions_topic ON grammar_sessions (topic_id, sequence);
    CREATE INDEX IF NOT EXISTS grammar_sessions_completed_on ON grammar_sessions (completed_on);
    CREATE TABLE IF NOT EXISTS grammar_answers (
      session_sequence INTEGER NOT NULL,
      topic_id TEXT NOT NULL,
      exercise_id TEXT NOT NULL,
      correct INTEGER NOT NULL,
      PRIMARY KEY (session_sequence, topic_id, exercise_id)
    );
    CREATE INDEX IF NOT EXISTS grammar_answers_topic ON grammar_answers (topic_id, session_sequence);
    CREATE TABLE IF NOT EXISTS grammar_pass_marks (
      difficulty TEXT PRIMARY KEY CHECK (difficulty IN ('medium', 'hard')),
      mark INTEGER NOT NULL CHECK (mark BETWEEN 1 AND 100)
    );
    CREATE TABLE IF NOT EXISTS grammar_follow_ups (
      topic_id TEXT PRIMARY KEY NOT NULL,
      step INTEGER NOT NULL,
      due_on TEXT,
      difficulty TEXT NOT NULL
    );
  `);
  await db.withExclusiveTransactionAsync(async transaction => {
    const columns = await transaction.getAllAsync<{ name: string }>('PRAGMA table_info(grammar_sessions)');
    if (!columns.some(column => column.name === 'pass_mark')) {
      await transaction.execAsync('ALTER TABLE grammar_sessions ADD COLUMN pass_mark INTEGER');
      // Earlier versions unlocked the path after a completed lesson.
      await transaction.execAsync("UPDATE grammar_sessions SET pass_mark = 0 WHERE kind = 'lesson'");
    }
    for (const lesson of grammarLessons) {
      await transaction.runAsync(`
        INSERT OR IGNORE INTO grammar_syllabus (topic_id, position)
        VALUES (?, (SELECT COALESCE(MAX(position), -1) + 1 FROM grammar_syllabus))
      `, lesson.id);
    }
  });
}

export async function getGrammarPassMarks(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<{ difficulty: Difficulty; mark: number }>('SELECT difficulty, mark FROM grammar_pass_marks');
  const marks = { ...defaultGrammarPassMarks };
  for (const row of rows) marks[row.difficulty] = row.mark;
  return marks;
}

export async function saveGrammarPassMarks(db: SQLiteDatabase, marks: Record<Difficulty, number>) {
  await db.runAsync(`
    INSERT INTO grammar_pass_marks (difficulty, mark) VALUES ('medium', ?), ('hard', ?)
    ON CONFLICT(difficulty) DO UPDATE SET mark = excluded.mark
  `, marks.medium, marks.hard);
}

export async function listGrammarSyllabus(db: SQLiteDatabase): Promise<GrammarTopicStatus[]> {
  const rows = await db.getAllAsync<{
    id: string; mediumDone: number | null; hardDone: number | null;
    reviewDueOn: string | null; reviewDifficulty: Difficulty | null; recommended: number;
  }>(`
    WITH lesson_progress AS (
      SELECT topic_id,
        MAX(difficulty = 'medium' AND (pass_mark = 0 OR mastered = 1)) AS medium_done,
        MAX(difficulty = 'hard' AND (pass_mark = 0 OR mastered = 1)) AS hard_done,
        MAX(CASE WHEN mastered = 1 THEN sequence ELSE 0 END) AS mastery
      FROM grammar_sessions WHERE kind = 'lesson'
      GROUP BY topic_id
    ), repeat_topics AS (
      SELECT answers.topic_id
      FROM grammar_answers AS answers
      JOIN lesson_progress AS progress ON progress.topic_id = answers.topic_id
      WHERE answers.correct = 0 AND answers.session_sequence > progress.mastery
      GROUP BY answers.topic_id
      HAVING COUNT(*) >= ? AND COUNT(DISTINCT answers.session_sequence) >= ?
    )
    SELECT syllabus.topic_id AS id, progress.medium_done AS mediumDone, progress.hard_done AS hardDone,
      follow_ups.due_on AS reviewDueOn, follow_ups.difficulty AS reviewDifficulty,
      repeat_topics.topic_id IS NOT NULL AS recommended
    FROM grammar_syllabus AS syllabus
    LEFT JOIN lesson_progress AS progress ON progress.topic_id = syllabus.topic_id
    LEFT JOIN grammar_follow_ups AS follow_ups ON follow_ups.topic_id = syllabus.topic_id
    LEFT JOIN repeat_topics ON repeat_topics.topic_id = syllabus.topic_id
    ORDER BY syllabus.position, syllabus.topic_id
  `, repeatMistakeCount, repeatSessionCount);
  let foundUpcoming = false;
  return rows.flatMap(row => {
    const lesson = getGrammarLesson(row.id);
    if (!lesson) return [];
    const completed = !!row.mediumDone || !!row.hardDone;
    const available = completed || !foundUpcoming;
    if (!completed) foundUpcoming = true;
    return [{ ...row, title: lesson.title, summary: lesson.summary, available,
      mediumDone: !!row.mediumDone, hardDone: !!row.hardDone, recommended: !!row.recommended }];
  });
}

export function isGrammarTopicComplete(topic: GrammarTopicStatus) {
  return topic.mediumDone || topic.hardDone;
}

export async function moveUpcomingGrammarTopic(db: SQLiteDatabase, topicId: string, direction: 'up' | 'down') {
  await db.withExclusiveTransactionAsync(async transaction => {
    const rows = await transaction.getAllAsync<{ id: string; position: number }>(`
      SELECT topic_id AS id, position FROM grammar_syllabus AS syllabus
      WHERE NOT EXISTS (SELECT 1 FROM grammar_sessions WHERE topic_id = syllabus.topic_id AND kind = 'lesson' AND (pass_mark = 0 OR mastered = 1))
      ORDER BY position, topic_id
    `);
    const upcoming = rows.filter(row => getGrammarLesson(row.id));
    const index = upcoming.findIndex(row => row.id === topicId);
    if (index < 0) return;
    const neighbor = upcoming[index + (direction === 'up' ? -1 : 1)];
    if (!neighbor) return;
    await transaction.runAsync('UPDATE grammar_syllabus SET position = ? WHERE topic_id = ?', neighbor.position, topicId);
    await transaction.runAsync('UPDATE grammar_syllabus SET position = ? WHERE topic_id = ?', upcoming[index].position, neighbor.id);
  });
}

const followUpQuestionCount = 2;

function followUpSet(exercises: GrammarExercise[], step: number) {
  const start = step * followUpQuestionCount;
  return exercises.slice(start, start + followUpQuestionCount);
}

function makeQuestion(exercise: GrammarExercise, topicId: string, difficulty: Difficulty): GrammarQuestion {
  const options = exercise.options?.slice();
  if (options) {
    for (let index = options.length - 1; index > 0; index -= 1) {
      const target = Math.floor(Math.random() * (index + 1));
      [options[index], options[target]] = [options[target], options[index]];
    }
  }
  return { ...exercise, options, topicId, difficulty };
}

export async function loadGrammarSession(db: SQLiteDatabase, topicId: string, difficulty: Difficulty, kind: SessionKind, now = new Date()) {
  const lesson = getGrammarLesson(topicId);
  if (!lesson) return null;
  if (kind === 'follow-up') {
    const due = await db.getFirstAsync<{ step: number }>(`
      SELECT step FROM grammar_follow_ups WHERE topic_id = ? AND difficulty = ? AND due_on <= ?
    `, topicId, difficulty, localReviewDay(now));
    if (!due) return null;
    const questions = followUpSet(lesson.reviewExercises[difficulty], due.step).map(exercise => makeQuestion(exercise, topicId, difficulty));
    return { lesson, recap: [], questions, passMark: null };
  }
  if (!(await listGrammarSyllabus(db)).some(topic => topic.id === topicId && topic.available)) return null;
  const passMark = (await getGrammarPassMarks(db))[difficulty];
  const completed = await db.getAllAsync<{ id: string; attempts: number; hardDone: number }>(`
    SELECT sessions.topic_id AS id, MAX(sessions.difficulty = 'hard') AS hardDone, (
      SELECT COUNT(DISTINCT answers.session_sequence) FROM grammar_answers AS answers
      JOIN grammar_sessions AS recap_sessions ON recap_sessions.sequence = answers.session_sequence
      WHERE answers.topic_id = sessions.topic_id AND recap_sessions.topic_id != answers.topic_id
    ) AS attempts
    FROM grammar_sessions AS sessions
    WHERE sessions.kind = 'lesson' AND (sessions.pass_mark = 0 OR sessions.mastered = 1) AND sessions.topic_id != ?
    GROUP BY sessions.topic_id ORDER BY MAX(sessions.sequence) DESC
  `, topicId);
  const completedTopics = completed.filter(item => getGrammarLesson(item.id)).slice(0, 2);
  const recap: GrammarQuestion[] = completedTopics.flatMap(item => {
    const other = getGrammarLesson(item.id);
    if (!other) return [];
    const recapDifficulty = difficulty === 'hard' && item.hardDone ? 'hard' : 'medium';
    const pool = other.reviewExercises[recapDifficulty];
    const question = pool.length ? pool[item.attempts % pool.length] : undefined;
    return question ? [makeQuestion(question, other.id, recapDifficulty)] : [];
  });
  const slot = grammarTestTranslationSlot(topicId, difficulty);
  const translation = slot && lesson.translations?.[difficulty].find(exercise => exercise.id === slot.translationId);
  const testTranslation = slot && translation && lesson.exercises[difficulty].some(exercise => exercise.id === slot.offlineId)
    ? { ...slot, exercise: translation } : undefined;
  return { lesson, recap, passMark, testTranslation, questions: lesson.exercises[difficulty].map(exercise => makeQuestion(exercise, topicId, difficulty)) };
}

export async function saveGrammarSession(db: SQLiteDatabase, result: GrammarResult, now = new Date()) {
  const { topicId, difficulty, kind, answers } = result;
  const lesson = getGrammarLesson(topicId);
  if (!lesson) throw new Error('Grammar topic not found.');
  const topicAnswers = answers.filter(answer => answer.topicId === topicId);
  const today = localReviewDay(now);
  const passMark = kind === 'lesson' ? result.passMark ?? defaultGrammarPassMarks[difficulty] : null;
  if (passMark !== null && (!Number.isInteger(passMark) || passMark < 1 || passMark > 100)) {
    throw new Error('Invalid grammar pass mark.');
  }
  const mastered = passMark !== null && summarizeGrammarTest(topicAnswers.filter(answer => answer.correct).length, topicAnswers.length, passMark).passed;
  await db.withExclusiveTransactionAsync(async transaction => {
    const recorded = await transaction.getFirstAsync('SELECT 1 FROM grammar_sessions WHERE id = ?', result.id);
    if (recorded) return;

    if (kind === 'lesson' && !(await listGrammarSyllabus(transaction)).some(topic => topic.id === topicId && topic.available)) {
      throw new Error('This grammar topic is locked.');
    }

    const followUp = await transaction.getFirstAsync<{ step: number; dueOn: string | null; difficulty: Difficulty }>(`
      SELECT step, due_on AS dueOn, difficulty FROM grammar_follow_ups WHERE topic_id = ?
    `, topicId);
    if (kind === 'follow-up' && (!followUp?.dueOn || followUp.dueOn > today || followUp.difficulty !== difficulty)) {
      throw new Error('This follow-up is no longer due.');
    }
    const exercises = kind === 'follow-up' && followUp
      ? followUpSet(lesson.reviewExercises[difficulty], followUp.step) : lesson.exercises[difficulty];
    const slot = kind === 'lesson' ? grammarTestTranslationSlot(topicId, difficulty) : undefined;
    const alternative = slot && lesson.translations?.[difficulty].some(exercise => exercise.id === slot.translationId)
      ? slot : undefined;
    if (!hasAllGrammarTestAnswers(exercises.map(exercise => exercise.id), topicAnswers.map(answer => answer.exerciseId), alternative)) {
      throw new Error('Complete every exercise before saving.');
    }

    const session = await transaction.runAsync(`
      INSERT INTO grammar_sessions (id, topic_id, difficulty, kind, completed_on, mastered, pass_mark) VALUES (?, ?, ?, ?, ?, ?, ?)
    `, result.id, topicId, difficulty, kind, today, Number(mastered), passMark);
    for (const answer of answers) {
      await transaction.runAsync(`
        INSERT INTO grammar_answers (session_sequence, topic_id, exercise_id, correct) VALUES (?, ?, ?, ?)
      `, session.lastInsertRowId, answer.topicId, answer.exerciseId, Number(answer.correct));
    }

    await recordStudyMistakes(transaction, answers.flatMap(answer => answer.mistake ? [{
      ...answer.mistake,
      id: `grammar:${session.lastInsertRowId}:${answer.topicId}:${answer.exerciseId}`,
    }] : []), now);

    if (!followUp && mastered) {
      await transaction.runAsync('INSERT INTO grammar_follow_ups (topic_id, step, due_on, difficulty) VALUES (?, 0, ?, ?)',
        topicId, localReviewDay(now, followUpIntervals[0]), difficulty);
    } else if (followUp && kind === 'follow-up') {
      const step = followUp.step + 1;
      const interval = followUpIntervals[step];
      await transaction.runAsync('UPDATE grammar_follow_ups SET step = ?, due_on = ? WHERE topic_id = ?',
        step, interval === undefined ? null : localReviewDay(now, interval), topicId);
    }
  });
}
