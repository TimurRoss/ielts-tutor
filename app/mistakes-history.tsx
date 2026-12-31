import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clearStudyMistakes, type MistakeKind, type StudyMistake } from '../src/mistakes-db';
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
  const db = useSQLiteContext();
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(0);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState(false);
  const clearInProgress = useRef(false);

  async function clearHistory() {
    if (clearInProgress.current) return;
    clearInProgress.current = true;
    setClearing(true);
    setClearError(false);
    try {
      await clearStudyMistakes(db);
      setFilter('all');
      setPage(0);
      setHistoryVersion(version => version + 1);
    } catch {
      setClearError(true);
    } finally {
      clearInProgress.current = false;
      setClearing(false);
    }
  }

  function confirmClear() {
    Alert.alert('Clear mistakes history?', 'This permanently removes mistakes from all categories on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear history', style: 'destructive', onPress: () => void clearHistory() },
    ]);
  }

  return <View style={styles.screen}>
    <View style={local.filters}>
      {(Object.keys(kindLabels) as Filter[]).map(value => <Pressable key={value} accessibilityRole="button"
        accessibilityState={{ selected: filter === value }} style={[local.filter, filter === value && local.selected]}
        onPress={() => { setFilter(value); setPage(0); }}>
        <Text style={[styles.label, filter === value && local.selectedLabel]}>{kindLabels[value]}</Text>
      </Pressable>)}
    </View>
    <View style={local.clearControls}>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: clearing, busy: clearing }}
        disabled={clearing} style={local.clearButton} onPress={confirmClear}>
        <Text style={styles.error}>{clearing ? 'Clearing…' : 'Clear history'}</Text>
      </Pressable>
      {clearError && <Message error>Could not clear mistakes history. Try again.</Message>}
    </View>
    <MistakesPage key={`${historyVersion}-${filter}-${page}`} filter={filter} page={page} onPage={setPage} />
  </View>;
}

const local = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 20, paddingTop: 10 },
  filter: { minHeight: 44, borderRadius: 12, paddingHorizontal: 12, justifyContent: 'center', backgroundColor: colors.surface },
  selected: { backgroundColor: colors.blueLight },
  selectedLabel: { color: colors.blueText },
  clearControls: { paddingHorizontal: 20 },
  clearButton: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  caption: { color: colors.muted, fontSize: 13 },
  answer: { backgroundColor: colors.errorLight, padding: 10, borderRadius: 10, gap: 3 },
  correction: { backgroundColor: colors.blueLight, padding: 10, borderRadius: 10, gap: 3 },
  pages: { gap: 8 },
});
