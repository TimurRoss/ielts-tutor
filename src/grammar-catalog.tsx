import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { isGrammarTopicComplete, listGrammarSyllabus, moveUpcomingGrammarTopic, type GrammarTopicStatus } from './grammar-db';
import { grammarDifficulties, type Difficulty, type SessionKind } from './grammar';
import { localReviewDay } from './review';
import { Action, colors, Loading, Message, styles } from './ui';
import { useVocabularyQuery } from './use-vocabulary-query';

export function GrammarCatalog({ search }: { search: string }) {
  const router = useRouter();
  const db = useSQLiteContext();
  const [revision, setRevision] = useState(0);
  const result = useVocabularyQuery(useCallback(() => listGrammarSyllabus(db), [db, revision]));
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const today = localReviewDay(new Date());
  if (!result) return <Loading />;
  if ('error' in result) return <Message error>Could not load the grammar path.</Message>;

  const allTopics = result.data;
  const query = search.trim().toLowerCase();
  const topics = editing ? allTopics : allTopics.filter(topic => topic.title.toLowerCase().includes(query));
  const completed = topics.filter(isGrammarTopicComplete);
  const upcoming = topics.filter(topic => !isGrammarTopicComplete(topic));
  const nextTopic = allTopics.find(topic => !isGrammarTopicComplete(topic));
  const recommendations = completed.filter(topic => topic.recommended);
  const due = completed.filter(topic => topic.reviewDueOn && topic.reviewDueOn <= today && topic.reviewDifficulty);

  function open(topicId: string, difficulty: Difficulty, kind: SessionKind = 'lesson') {
    router.push({ pathname: '/grammar-session/[topicId]', params: { topicId, difficulty, kind } });
  }

  async function move(topicId: string, direction: 'up' | 'down') {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      await moveUpcomingGrammarTopic(db, topicId, direction);
      setRevision(value => value + 1);
      setSaved(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  function topicRow(topic: GrammarTopicStatus, index: number, done: boolean) {
    const next = topic.id === nextTopic?.id;
    const selected = topic.id === selectedId;
    const badge = done ? 'COMPLETED' : next ? 'NEXT' : 'LOCKED';
    return <View style={local.topicBlock} key={topic.id}>
      <View style={[local.row, done && local.completed, selected && local.selected, editing && !done && local.editRow]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${topic.title}, ${badge.toLowerCase()}`} accessibilityState={{ expanded: selected, disabled: editing }}
          style={local.topicAction} disabled={editing} onPress={() => setSelectedId(selected ? undefined : topic.id)}>
          <View style={[local.tile, done && local.completedTile]}><Text style={[local.tileText, done && local.white]}>{done ? '✓' : index + 1}</Text></View>
          <Text style={[local.topicName, done && local.completedText]}>{topic.title}</Text>
          {!editing && (badge ? <Text style={[local.badge, done && local.completedBadge, !topic.available && local.lockedBadge]}>{badge}</Text> : <Text style={local.chevron}>›</Text>)}
        </Pressable>
        {editing && !done && <View style={local.actions}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Move ${topic.title} up`} disabled={busy || index === 0}
            onPress={() => void move(topic.id, 'up')} style={[local.move, index === 0 && local.disabled]}><Text style={local.link}>↑</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Move ${topic.title} down`} disabled={busy || index === upcoming.length - 1}
            onPress={() => void move(topic.id, 'down')} style={[local.move, index === upcoming.length - 1 && local.disabled]}><Text style={local.link}>↓</Text></Pressable>
        </View>}
      </View>
      {!editing && selected && <View style={styles.panel}>
        {!!topic.summary && <Text style={styles.body}>{topic.summary}</Text>}
        {topic.reviewDueOn && topic.reviewDueOn > today && <Text style={styles.body}>Next follow-up: {topic.reviewDueOn}</Text>}
        {!topic.available && <Text style={styles.body}>Pass {nextTopic?.title ?? 'the next topic'} to continue through the grammar path.</Text>}
        {topic.available && grammarDifficulties.map(difficulty => {
          const label = difficulty === 'medium' ? 'Medium' : 'Hard';
          const alreadyCompleted = difficulty === 'medium' ? topic.mediumDone : topic.hardDone;
          return <Action key={difficulty} label={`${alreadyCompleted ? 'Repeat' : 'Start'} ${label}`}
            secondary={difficulty === 'hard'} onPress={() => open(topic.id, difficulty)} />;
        })}
      </View>}
    </View>;
  }

  return <View style={local.path}>
    {!editing && saved && <Text accessibilityLiveRegion="polite" style={local.saved}>✓ Order saved</Text>}
    <View style={local.pathHeader}>
      <Text accessibilityRole="header" style={local.pathTitle}>Grammar path</Text>
      {upcoming.length > 1 && (editing || !query) && <Pressable accessibilityRole="button" disabled={busy}
        onPress={() => {
          if (!editing) setSaved(false);
          setEditing(value => !value);
          setError(false);
          setSelectedId(undefined);
        }}
        style={local.orderButton}>
        <Text style={local.link}>{editing ? 'Done' : '↕ Edit order'}</Text>
      </Pressable>}
    </View>
    {error && <Message error>Could not save this order. Try again.</Message>}
    {topics.length === 0 && <Message>No grammar topics found.</Message>}
    {!editing && recommendations.length > 0 && <View style={local.group}>
      <Text style={local.caption}>RECOMMENDED</Text>
      {recommendations.map(topic => <View key={topic.id} style={styles.panel}>
        <Text style={local.topicName}>{topic.title}</Text>
        <Text style={styles.body}>Repeated mistakes in recent practice.</Text>
        <Action label={`Review lesson: ${topic.title}`} secondary onPress={() => open(topic.id, topic.hardDone ? 'hard' : 'medium')} />
      </View>)}
    </View>}
    {!editing && due.length > 0 && <View style={local.group}>
      <Text style={local.caption}>FOLLOW-UP DUE</Text>
      {due.map(topic => <Action key={topic.id} label={`Practice: ${topic.title}`} secondary
        onPress={() => { if (topic.reviewDifficulty) open(topic.id, topic.reviewDifficulty, 'follow-up'); }} />)}
    </View>}
    {!editing && completed.length > 0 && <View style={local.group}>
      <Text style={local.caption}>COMPLETED · {completed.length}</Text>
      {completed.map((topic, index) => topicRow(topic, index, true))}
    </View>}
    {upcoming.length > 0 && <View style={local.group}>
      <Text style={local.caption}>UPCOMING · {upcoming.length}</Text>
      {upcoming.map((topic, index) => topicRow(topic, index, false))}
    </View>}
  </View>;
}

const font = { fontFamily: 'Inter' } as const;
const local = StyleSheet.create({
  path: { gap: 12 }, pathHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  pathTitle: { ...font, color: colors.text, fontSize: 16, fontWeight: '600' },
  link: { ...font, color: colors.blueText, fontSize: 13, fontWeight: '500' },
  orderButton: { backgroundColor: colors.surface, borderRadius: 12, borderColor: colors.border, borderWidth: 1, minHeight: 40, justifyContent: 'center', paddingHorizontal: 12 },
  saved: { ...font, color: '#086447', backgroundColor: '#E1F3EA', padding: 12, borderRadius: 14, fontSize: 13 },
  group: { gap: 8 }, topicBlock: { gap: 8 }, caption: { ...font, color: colors.muted, fontSize: 11, letterSpacing: 0.6 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 15, borderColor: colors.border, borderWidth: 1, paddingHorizontal: 10, gap: 4 },
  editRow: { paddingRight: 4 }, topicAction: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 49, gap: 8, paddingVertical: 7 },
  selected: { borderColor: colors.blue }, completed: { backgroundColor: '#E1F3EA', borderColor: '#A8DCC4' },
  tile: { width: 26, height: 26, borderRadius: 9, backgroundColor: colors.blueLight, alignItems: 'center', justifyContent: 'center' },
  tileText: { ...font, color: colors.blueText, fontSize: 12, fontWeight: '700' }, completedTile: { backgroundColor: '#08795B' }, white: { color: colors.surface },
  topicName: { ...font, color: colors.text, fontSize: 14, flexShrink: 1, flexGrow: 1 }, completedText: { color: '#086447' },
  badge: { ...font, color: colors.surface, fontWeight: '700', fontSize: 9, backgroundColor: colors.blue, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 5 },
  completedBadge: { backgroundColor: '#08795B' }, lockedBadge: { backgroundColor: colors.muted }, chevron: { color: colors.muted, fontSize: 18 },
  actions: { flexDirection: 'row', gap: 4 }, move: { width: 39, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blueLight, borderRadius: 10 },
  disabled: { opacity: 0.4 },
});
