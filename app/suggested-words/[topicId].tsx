import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { loadSuggestedWords, saveSuggestedWords, suggestedBatchSize } from '../../src/suggested-words';
import { Action, colors, Loading, Message, styles } from '../../src/ui';

type Session = NonNullable<Awaited<ReturnType<typeof loadSuggestedWords>>>;

export default function SuggestedWords() {
  const { topicId } = useLocalSearchParams<{ topicId: string }>();
  const router = useRouter();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<Session | null>();
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const [complete, setComplete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const savingRef = useRef(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    let active = true;
    setSession(undefined);
    setLoadError(false);
    setIndex(0);
    setComplete(false);
    setSaveError('');
    loadSuggestedWords(db, topicId).then(result => {
      if (active) setSession(result);
    }, () => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [db, topicId, attempt]);

  function reload() {
    setAttempt(value => value + 1);
  }

  function finish() {
    router.dismissTo({ pathname: '/topic/[topicId]', params: { topicId, suggested: 'yes' } });
  }

  async function advance() {
    if (!session || savingRef.current || complete) return;
    if (index + 1 < suggestedBatchSize) {
      setIndex(index + 1);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      await saveSuggestedWords(db, topicId, session.words);
      setComplete(true);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save these words.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const word = session?.words[index];
  return <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
    <View style={local.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to topic" disabled={saving}
        onPress={() => router.back()} style={local.back}><Text style={local.arrow}>‹</Text></Pressable>
      <Text accessibilityRole="header" style={local.title}>Suggested Words</Text>
    </View>
    {loadError ? <View style={styles.content}>
      <Message error>Could not load suggested words.</Message>
      <Action label="Try again" onPress={reload} />
    </View> : session === undefined ? <View style={styles.content}><Loading /></View>
      : !session ? <View style={styles.content}>
        <Message error>Suggested words are unavailable for this topic.</Message>
        <Action label="Go back" onPress={() => router.back()} />
      </View> : session.availableCount < suggestedBatchSize ? <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>Not enough new words</Text>
        <Message>{`Only ${session.availableCount} new ${session.availableCount === 1 ? 'word is' : 'words are'} available for ${session.topic.name}. A session needs five new words.`}</Message>
        <Action label="Back to topic" onPress={() => router.back()} />
      </View> : complete ? <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>Session complete</Text>
        <Message>Five words have been added to {session.topic.name}. Your first review is scheduled for tomorrow.</Message>
        <Action label="Done" onPress={finish} />
      </View> : word ? <>
        <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={styles.content}>
          <View style={local.topicRow}>
            <View style={local.topicChip}><Text style={local.topicLabel}>{session.topic.name}</Text></View>
            <Text style={local.progress}>{`Word ${index + 1} of ${suggestedBatchSize}`}</Text>
          </View>
          <View style={local.track}>
            {Array.from({ length: suggestedBatchSize }, (_, position) => <View key={position}
              style={[local.trackSegment, position <= index && local.trackActive]} />)}
          </View>
          <View style={[styles.panel, local.wordCard]}>
            <Text accessibilityRole="header" style={local.word}>{word.term}</Text>
            <Text style={styles.body}>{word.definition}</Text>
            <View style={local.example}>
              <Text style={local.exampleLabel}>EXAMPLE</Text>
              <Text style={styles.body}>{word.example}</Text>
            </View>
          </View>
          {saveError ? <Message error>{saveError}</Message> : null}
          {saveError ? <Action label="Reload suggestions" secondary onPress={reload} /> : null}
        </ScrollView>
        <View style={local.footer}>
          <Action label={saving ? 'Saving…' : index + 1 === suggestedBatchSize ? 'Finish and add five words' : 'Next word'}
            disabled={saving} onPress={() => void advance()} />
        </View>
      </> : null}
  </View>;
}

const font = { fontFamily: 'Inter' } as const;

const local = StyleSheet.create({
  header: { minHeight: 55, alignItems: 'center', justifyContent: 'center' },
  back: { position: 'absolute', left: 20, width: 40, height: 40, borderRadius: 20, borderColor: colors.border, borderWidth: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  arrow: { color: colors.muted, fontSize: 26, lineHeight: 28 },
  title: { ...font, color: colors.text, fontSize: 16, fontWeight: '600' },
  topicRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  topicChip: { alignSelf: 'flex-start', borderRadius: 8, backgroundColor: '#E1F3EA', paddingHorizontal: 10, paddingVertical: 6 },
  topicLabel: { ...font, color: '#086447', fontSize: 12, fontWeight: '600' },
  progress: { ...font, color: colors.muted, fontSize: 12 },
  track: { flexDirection: 'row', gap: 5 },
  trackSegment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.border },
  trackActive: { backgroundColor: colors.blue },
  wordCard: { gap: 12 },
  word: { ...font, color: colors.text, fontSize: 24, fontWeight: '700' },
  example: { borderRadius: 12, backgroundColor: colors.background, padding: 12, gap: 5 },
  exampleLabel: { ...font, color: colors.muted, fontSize: 11, letterSpacing: 0.4 },
  empty: { flex: 1, justifyContent: 'center' },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
});
