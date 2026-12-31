import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import type { TranslationExercise, TranslationResult } from '../../src/arena';
import type { Difficulty } from '../../src/grammar';
import { getGrammarLesson } from '../../src/grammar-content';
import { listGrammarSyllabus } from '../../src/grammar-db';
import { GrammarTranslationQuestion } from '../../src/grammar-translation-question';
import type { MistakeDetails } from '../../src/mistakes-db';
import { saveTranslationPractice } from '../../src/study-progress-db';
import { maxTranslationQuestions, scoreTranslation, selectTranslationQuestions, translationMistake, translationPointsPerAnswer, type TranslationPracticeHints } from '../../src/translation-practice';
import { TranslationPracticeSetup } from '../../src/translation-practice-setup';
import { Action, Loading, Message, styles } from '../../src/ui';
import { useVocabularyQuery } from '../../src/use-vocabulary-query';

export default function GrammarTranslationRoute() {
  const { topicId, difficulty } = useLocalSearchParams<{ topicId?: string; difficulty?: string }>();
  const lesson = typeof topicId === 'string' ? getGrammarLesson(topicId) : undefined;
  const level = difficulty === 'medium' || difficulty === 'hard' ? difficulty : undefined;
  const exercises = level && lesson?.translations?.[level];
  if (!lesson || !level || !exercises || exercises.length === 0) return <View style={[styles.screen, styles.content]}>
    <Message>Translation practice is unavailable for this topic.</Message>
  </View>;
  return <TranslationAccess key={`${lesson.id}-${level}`} topicId={lesson.id} topic={lesson.title} level={level} exercises={exercises} />;
}

function TranslationAccess({ topicId, topic, level, exercises }: {
  topicId: string; topic: string; level: Difficulty; exercises: TranslationExercise[];
}) {
  const db = useSQLiteContext();
  const access = useVocabularyQuery(useCallback(async () =>
    (await listGrammarSyllabus(db)).some(entry => entry.id === topicId && entry.available), [db, topicId]));
  if (access && 'data' in access && access.data) {
    return <TranslationPractice topic={topic} level={level} exercises={exercises} />;
  }
  return <View style={[styles.screen, styles.content]}>
    {!access ? <Loading /> : 'error' in access ? <Message error>Could not load translation practice.</Message>
      : <Message>Pass the previous topic to unlock translation practice for this lesson.</Message>}
  </View>;
}

function TranslationPractice({ topic, level, exercises }: { topic: string; level: Difficulty; exercises: TranslationExercise[] }) {
  const router = useRouter();
  const db = useSQLiteContext();
  const [session, setSession] = useState<{ id: string; questions: TranslationExercise[]; hints: TranslationPracticeHints }>();
  const [progress, setProgress] = useState<{
    index: number; points: number; complete: boolean; mistakes: (MistakeDetails & { id: string })[];
  }>({ index: 0, points: 0, complete: false, mistakes: [] });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const finishing = useRef(false);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/library');
  }

  if (!session) return <View style={styles.screen}>
    <TranslationPracticeSetup maxQuestions={Math.min(exercises.length, maxTranslationQuestions)} onCancel={close}
      onStart={(count, hints) => setSession({
        id: `translation-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        questions: selectTranslationQuestions(exercises, count),
        hints,
      })} />
  </View>;

  const { id, questions, hints } = session;
  const { index, points } = progress;
  const question = questions[index];

  async function continuePractice(assessment: TranslationResult, answer: string) {
    const earned = scoreTranslation(assessment).total;
    const mistake = translationMistake(topic, level, question, answer, assessment);
    const mistakes = mistake ? [...progress.mistakes, { ...mistake, id: `practice:${id}:${question.id}` }] : progress.mistakes;
    if (index + 1 < questions.length) {
      setProgress(current => current.index === index
        ? { index: index + 1, points: current.points + earned, complete: false, mistakes }
        : current);
      return;
    }
    if (finishing.current) return;
    finishing.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      await saveTranslationPractice(db, { id, questionCount: questions.length, mistakes });
      setProgress({ index, points: points + earned, complete: true, mistakes });
    } catch {
      finishing.current = false;
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  if (progress.complete) return <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.section}>Translation practice complete</Text>
      <Text style={styles.body}>{topic} · {questions.length} translations</Text>
      <Text style={styles.title}>{points}/{questions.length * translationPointsPerAnswer}</Text>
    </View>
    <Action label="Done" onPress={close} />
  </ScrollView>;

  return <ScrollView key={question.id} style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <GrammarTranslationQuestion topic={topic} level={level} question={question} practiceHints={hints}
      index={index} total={questions.length} saving={saving} saveError={saveError}
      onContinue={(assessment, answer) => void continuePractice(assessment, answer)} />
  </ScrollView>;
}
