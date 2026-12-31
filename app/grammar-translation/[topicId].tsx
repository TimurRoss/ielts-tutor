import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { TranslationExercise } from '../../src/arena';
import type { Difficulty } from '../../src/grammar';
import { getGrammarLesson } from '../../src/grammar-content';
import { listGrammarSyllabus } from '../../src/grammar-db';
import { GrammarTranslationQuestion } from '../../src/grammar-translation-question';
import { Loading, Message, styles } from '../../src/ui';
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
  return <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <GrammarTranslationQuestion key={exercises[index].id} topic={topic} level={level} question={exercises[index]}
      index={index} total={exercises.length} onContinue={() => {
        if (index + 1 < exercises.length) setIndex(index + 1);
        else router.back();
      }} />
  </ScrollView>;
}
