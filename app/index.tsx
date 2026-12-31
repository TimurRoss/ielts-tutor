import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { useVocabularyQuery } from '../src/use-vocabulary-query';
import { countDueVocabularyCards } from '../src/vocabulary-db';
import { isGrammarTopicComplete, listGrammarSyllabus } from '../src/grammar-db';
import { grammarLessons } from '../src/grammar-content';
import Home from '../src/home';
import { deriveStudyProgress } from '../src/study-progress';
import { defaultStreakTargets } from '../src/streak-targets';
import { getStudyProgress } from '../src/study-progress-db';
import { useStudyClock } from '../src/use-study-clock';
import { localReviewDay } from '../src/review';
import { getVocabularyMastery } from '../src/vocabulary-mastery-db';

export default function Today() {
  const router = useRouter();
  const db = useSQLiteContext();
  const now = useStudyClock();
  const due = useVocabularyQuery(useCallback(() => countDueVocabularyCards(db, now), [db, now]));
  const today = localReviewDay(now);
  const mastery = useVocabularyQuery(useCallback(() => getVocabularyMastery(db, today), [db, today]));
  const study = useVocabularyQuery(useCallback(() => getStudyProgress(db, now), [db, now]));
  const syllabus = useVocabularyQuery(useCallback(() => listGrammarSyllabus(db), [db]));
  const grammar = syllabus && 'data' in syllabus
    ? syllabus.data.find(topic => !isGrammarTopicComplete(topic)) ?? syllabus.data[0]
    : undefined;
  return <Home
    study={study && 'data' in study ? study.data : {
      ...deriveStudyProgress([], now), targets: defaultStreakTargets, grammarCount: 0, reviewedCount: 0,
    }}
    grammarTitle={grammar?.title ?? grammarLessons[0].title}
    onGrammar={grammar ? () => router.push({ pathname: '/grammar-session/[topicId]', params: { topicId: grammar.id, difficulty: 'medium', kind: 'lesson' } }) : undefined}
    dueCount={due && 'data' in due ? due.data : undefined}
    onReview={() => router.navigate('/review')}
    onStartReview={() => router.push({ pathname: '/review', params: { start: '1' } })}
    vocabularyMastery={mastery && 'data' in mastery ? mastery.data : undefined}
    onVocabularyStatistics={() => router.push({ pathname: '/statistics', params: { tab: 'words' } })}
    onStatistics={() => router.push('/statistics')}
    onCapture={() => router.push('/quick-capture')}
    onLibrary={() => router.navigate('/library')}
    onProfile={() => router.navigate('/profile')}
  />;
}
