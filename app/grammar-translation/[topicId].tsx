import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Keyboard, ScrollView, Text, TextInput, View } from 'react-native';
import { assessTranslation, type TranslationExercise, type TranslationResult } from '../../src/arena';
import { loadArenaSettings } from '../../src/arena-settings-store';
import type { Difficulty } from '../../src/grammar';
import { getGrammarLesson } from '../../src/grammar-content';
import { listGrammarSyllabus } from '../../src/grammar-db';
import { Action, Loading, Message, styles } from '../../src/ui';
import { useArenaRequest } from '../../src/use-arena-request';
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
  const [index, setIndex] = useState(0);
  return <TranslationQuestion key={exercises[index].id} topic={topic} level={level} question={exercises[index]}
    index={index} total={exercises.length} onContinue={() => {
      if (index + 1 < exercises.length) setIndex(index + 1);
      else router.back();
    }} />;
}

function TranslationQuestion({ topic, level, question, index, total, onContinue }: {
  topic: string; level: Difficulty; question: TranslationExercise; index: number; total: number; onContinue: () => void;
}) {
  const router = useRouter();
  const [answer, setAnswer] = useState('');
  const grading = useArenaRequest<TranslationResult>();
  const assessment = grading.result;
  return <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.panel}>
      <Text style={styles.label}>{topic} · {level === 'medium' ? 'Medium' : 'Hard'}</Text>
      <Text style={styles.body}>{index + 1} of {total} · Unscored practice</Text>
      <Text accessibilityRole="header" style={styles.section}>Translate into English</Text>
      <Text style={styles.label}>{question.source}</Text>
      <Text style={styles.body}>Target grammar: {question.targetGrammar}</Text>
      <TextInput accessibilityLabel="Your English translation" placeholder="Write your English translation"
        value={answer} onChangeText={setAnswer} editable={!grading.busy && !assessment} multiline maxLength={1500}
        style={[styles.input, { minHeight: 96, textAlignVertical: 'top' }]} />
      {!assessment && <Action label={grading.busy ? 'Checking translation…' : 'Check translation'}
        disabled={!answer.trim() || grading.busy} onPress={() => {
          Keyboard.dismiss();
          void grading.run(async signal => assessTranslation(await loadArenaSettings(), {
            topic, difficulty: level, targetGrammar: question.targetGrammar, source: question.source,
            learnerTranslation: answer.trim(), referenceTranslations: question.references,
          }, signal));
        }} />}
      {grading.error && <>
        <Message error>{grading.error}</Message>
        <Action label="Open Settings" secondary onPress={() => router.push('/settings')} />
      </>}
    </View>
    {assessment && <View style={styles.panel} accessibilityLiveRegion="polite">
      <Text style={styles.section}>AI feedback</Text>
      <Text style={styles.body}>Meaning: {assessment.meaning}</Text>
      <Text style={styles.body}>Target grammar: {assessment.grammar}</Text>
      <Text style={styles.body}>English: {assessment.english}</Text>
      <Text style={styles.body}>{assessment.feedback}</Text>
      <Text style={styles.label}>Possible translation</Text>
      <Text style={styles.body}>{assessment.correction}</Text>
      <Action label={index + 1 < total ? 'Next translation' : 'Done'} onPress={onContinue} />
    </View>}
  </ScrollView>;
}
