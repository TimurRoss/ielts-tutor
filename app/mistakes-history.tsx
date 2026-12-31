import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MistakeKind, StudyMistake } from '../src/mistakes-db';
import { listStudyMistakes } from '../src/mistakes-history';
import { Action, colors, Loading, Message, styles } from '../src/ui';
import { useVocabularyQuery } from '../src/use-vocabulary-query';

const kindLabels = { all: 'All', grammar: 'Grammar', translation: 'Translation', vocabulary: 'Vocabulary' } as const;
type Filter = MistakeKind | 'all';
const dateFormat = new Intl.DateTimeFormat('en', { year: 'numeric', month: 'short', day: 'numeric' });

function MistakeCard({ mistake }: { mistake: StudyMistake }) {
  const [year, month, day] = mistake.day.split('-').map(Number);
  const date = dateFormat.format(new Date(year, month - 1, day, 12));
  const difficulty = mistake.difficulty === 'hard' ? 'Hard' : mistake.difficulty === 'medium' ? 'Medium' : null;
  const details = [kindLabels[mistake.kind], mistake.topic, difficulty, date].filter(Boolean).join(' · ');
  return <View style={styles.panel}>
    <Text style={local.caption}>{details}</Text>
    <Text style={styles.section}>{mistake.prompt}</Text>
    {mistake.answer ? <View style={local.answer}>
      <Text style={styles.error}>Your answer</Text>
      <Text style={styles.body}>{mistake.answer}</Text>
    </View> : null}
    {mistake.correction ? <View style={local.correction}>
      <Text style={styles.label}>{mistake.kind === 'translation' ? 'Possible translation' : 'Correct answer'}</Text>
      <Text style={styles.body}>{mistake.correction}</Text>
    </View> : null}
    {mistake.feedback ? <Text style={styles.body}>{mistake.feedback}</Text> : null}
  </View>;
}

function MistakesPage({ filter, page, onPage }: { filter: Filter; page: number; onPage: (page: number) => void }) {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [revision, setRevision] = useState(0);
  const result = useVocabularyQuery(useCallback(() => listStudyMistakes(db, filter, page), [db, filter, page, revision]));
  const data = result && 'data' in result ? result.data : undefined;

  return <FlatList style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 20 + insets.bottom }]}
    data={data?.items ?? []} keyExtractor={item => item.id} renderItem={({ item }) => <MistakeCard mistake={item} />}
    ListEmptyComponent={!result ? <Loading /> : 'error' in result ? <View style={styles.panel}>
      <Message error>Could not load mistakes.</Message>
      <Action label="Try again" secondary onPress={() => setRevision(value => value + 1)} />
    </View> : <Message>{filter === 'all' ? 'No mistakes recorded yet.' : `No ${kindLabels[filter].toLowerCase()} mistakes recorded yet.`}</Message>}
    ListFooterComponent={data && (page > 0 || data.hasOlder) ? <View style={local.pages}>
      {page > 0 && <Action label="Newer mistakes" secondary onPress={() => onPage(page - 1)} />}
      {data.hasOlder && <Action label="Older mistakes" secondary onPress={() => onPage(page + 1)} />}
    </View> : undefined}
  />;
}

export default function MistakesHistory() {
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(0);
  return <View style={styles.screen}>
    <View style={local.filters}>
      {(Object.keys(kindLabels) as Filter[]).map(value => <Pressable key={value} accessibilityRole="button"
        accessibilityState={{ selected: filter === value }} style={[local.filter, filter === value && local.selected]}
        onPress={() => { setFilter(value); setPage(0); }}>
        <Text style={[styles.label, filter === value && local.selectedLabel]}>{kindLabels[value]}</Text>
      </Pressable>)}
    </View>
    <MistakesPage key={`${filter}-${page}`} filter={filter} page={page} onPage={setPage} />
  </View>;
}

const local = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 20, paddingTop: 10 },
  filter: { minHeight: 44, borderRadius: 12, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: colors.surface },
  selected: { backgroundColor: colors.blueLight },
  selectedLabel: { color: colors.blueText },
  caption: { color: colors.muted, fontSize: 13 },
  answer: { backgroundColor: colors.errorLight, padding: 10, borderRadius: 10, gap: 3 },
  correction: { backgroundColor: colors.blueLight, padding: 10, borderRadius: 10, gap: 3 },
  pages: { gap: 8 },
});
