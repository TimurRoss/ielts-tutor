import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

export function useVocabularyQuery<T>(query: () => Promise<T>) {
  const [result, setResult] = useState<{ data: T } | { error: true }>();

  useFocusEffect(useCallback(() => {
    let active = true;
    query().then((data) => {
      if (active) setResult({ data });
    }, () => {
      if (active) setResult({ error: true });
    });
    return () => { active = false; };
  }, [query]));

  return result;
}
