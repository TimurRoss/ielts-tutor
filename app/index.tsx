import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { useVocabularyQuery } from '../src/use-vocabulary-query';
import { countDueVocabularyCards } from '../src/vocabulary-db';
import Home from '../src/home';

export default function Today() {
  const router = useRouter();
  const db = useSQLiteContext();
  const due = useVocabularyQuery(useCallback(() => countDueVocabularyCards(db), [db]));
  return <Home
    dueCount={due && 'data' in due ? due.data : undefined}
    onReview={() => router.navigate('/review')}
    onLibrary={() => router.navigate('/library')}
    onProfile={() => router.navigate('/profile')}
  />;
}
