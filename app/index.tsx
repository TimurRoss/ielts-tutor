import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { useVocabularyQuery } from '../src/use-vocabulary-query';
import { countDueVocabularyCards } from '../src/vocabulary-db';
import { isGrammarTopicComplete, listGrammarSyllabus } from '../src/grammar-db';
import { grammarLessons } from '../src/grammar-content';
import Home from '../src/home';

export default function Today() {
  const router = useRouter();
  const db = useSQLiteContext();
  const due = useVocabularyQuery(useCallback(() => countDueVocabularyCards(db), [db]));
  const syllabus = useVocabularyQuery(useCallback(() => listGrammarSyllabus(db), [db]));
  const grammar = syllabus && 'data' in syllabus
    ? syllabus.data.find(topic => !isGrammarTopicComplete(topic)) ?? syllabus.data.find(topic => topic.recommended) ?? syllabus.data[0]
    : undefined;
  return <Home
    grammarTitle={grammar?.title ?? grammarLessons[0].title}
    onGrammar={grammar ? () => router.push({ pathname: '/grammar-session/[topicId]', params: { topicId: grammar.id, difficulty: 'medium', kind: 'lesson' } }) : undefined}
    dueCount={due && 'data' in due ? due.data : undefined}
    onReview={() => router.navigate('/review')}
    onLibrary={() => router.navigate('/library')}
    onProfile={() => router.navigate('/profile')}
  />;
}
