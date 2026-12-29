import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import {
  Keyboard, Modal, Pressable, ScrollView, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  defaultCardSeparator, defaultTermSeparator, findMatchingCards, hasExactDuplicates,
  matchKey, normalizeLineEndings, parseCards,
} from '../src/card-import';
import type { ImportEntry, SavedCard } from '../src/card-import';
import { Action, cardCount, colors, Message, styles } from '../src/ui';
import { useVocabularyQuery } from '../src/use-vocabulary-query';
import { getVocabularyTopics, listCards, saveImport } from '../src/vocabulary-db';

export default function ImportCards() {
  const params = useLocalSearchParams<{ topicId?: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const [topicId, setTopicId] = useState(params.topicId);
  const topicResult = useVocabularyQuery(useCallback(() => getVocabularyTopics(db), [db]));
  const topics = topicResult && 'data' in topicResult ? topicResult.data : [];
  const topic = topics.find((item) => item.id === topicId);
  const [choosingTopic, setChoosingTopic] = useState(false);
  const [source, setSource] = useState('');
  const [termSeparator, setTermSeparator] = useState(defaultTermSeparator);
  const [cardSeparator, setCardSeparator] = useState(defaultCardSeparator);
  const [checked, setChecked] = useState(false);
  const [editing, setEditing] = useState(false);
  const [snapshot, setSnapshot] = useState<SavedCard[] | null>(null);
  const [removed, setRemoved] = useState(new Set<string>());
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const operation = useRef(false);
  const sourceInput = useRef<ComponentRef<typeof TextInput>>(null);
  const parsed = useMemo(() => parseCards(source, termSeparator, cardSeparator), [source, termSeparator, cardSeparator]);
  const errors = parsed.entries.filter((entry) => entry.error);
  const groups = useMemo(() => snapshot ? findMatchingCards(parsed.entries, snapshot) : [], [parsed, snapshot]);
  const exactDuplicates = groups.some((group) => hasExactDuplicates(group, removed));
  const incoming = parsed.entries.flatMap((entry) => entry.card && !removed.has(`incoming:${entry.number}`) ? [entry.card] : []);
  const removals = (snapshot ?? []).filter((card) => removed.has(`saved:${card.id}`)).map((card) => card.id);

  function editDraft() {
    setSnapshot(null);
    setRemoved(new Set());
    setMessage(undefined);
  }

  function selectError(entry: ImportEntry) {
    setEditing(true);
    requestAnimationFrame(() => {
      sourceInput.current?.focus();
      sourceInput.current?.setSelection(entry.start, entry.end);
    });
  }

  async function preview() {
    if (operation.current) return;
    Keyboard.dismiss();
    setEditing(false);
    setChecked(true);
    setMessage(undefined);
    if (parsed.error || errors.length > 0) return;
    if (parsed.entries.length === 0) {
      setMessage('Paste at least one card to preview.');
      return;
    }
    if (!topicId || !topic) {
      setMessage('Choose a topic for these cards.');
      return;
    }
    operation.current = true;
    setBusy(true);
    try {
      setSnapshot(await listCards(db, topicId));
    } catch {
      setMessage('Could not load the selected topic. Try again.');
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  function toggleRemoval(key: string) {
    setRemoved((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function confirm() {
    if (!snapshot || !topicId || exactDuplicates || operation.current) return;
    operation.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      await saveImport(db, topicId, snapshot, incoming, removals);
      router.dismissTo({ pathname: '/topic/[topicId]', params: { topicId, imported: 'yes' } });
    } catch {
      editDraft();
      setMessage('Could not save the import. Preview the cards again to reload the topic.');
    } finally {
      operation.current = false;
      setBusy(false);
    }
  }

  return <>
    <Stack.Screen options={{ title: 'Import cards' }} />
    <ScrollView key={snapshot ? 'preview' : 'draft'} style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {snapshot === null ? <>
        <View style={styles.panel}>
          <Text style={styles.section}>Destination</Text>
          <Action label={topic?.name ?? 'Choose topic'} secondary disabled={busy} onPress={() => {
            Keyboard.dismiss();
            setChoosingTopic(true);
          }} />
        </View>
        <View style={styles.panel}>
          <Text style={styles.section}>Separators</Text>
          <Text style={styles.label}>Term–definition separator</Text>
          <TextInput
            accessibilityLabel="Term–definition separator"
            testID="term-separator"
            style={styles.input} autoCapitalize="none" autoCorrect={false} editable={!busy}
            value={termSeparator} onChangeText={(value) => { editDraft(); setTermSeparator(value); }}
          />
          <Text style={styles.label}>Card separator</Text>
          <TextInput
            accessibilityLabel="Card separator"
            testID="card-separator"
            style={styles.input} autoCapitalize="none" autoCorrect={false} editable={!busy}
            value={cardSeparator} onChangeText={(value) => { editDraft(); setCardSeparator(value); }}
          />
          <Text style={styles.body}>Use {'\\t'} for a tab or {'\\n'} for a new line.</Text>
        </View>
        <View style={styles.panel}>
          <Text style={styles.section}>Card text</Text>
          {checked && errors.length > 0 && !editing
            ? <View style={[styles.input, { gap: 3 }]}>
              {parsed.entries.map((entry) => <Pressable
                key={entry.number}
                accessibilityRole="button"
                accessibilityHint="Edit this card in the pasted text"
                onPress={() => selectError(entry)}
                style={{ backgroundColor: entry.error ? colors.errorLight : undefined, borderRadius: 5, padding: 4 }}
              >
                <Text style={entry.error ? styles.error : styles.body}>{entry.number}. {entry.text || '(empty)'}</Text>
                {entry.error && <Text style={styles.error}>{entry.error}</Text>}
              </Pressable>)}
            </View>
            : <TextInput
              ref={sourceInput}
              accessibilityLabel="Card text"
              testID="card-text"
              style={[styles.input, { minHeight: 128, textAlignVertical: 'top' }]}
              placeholder="Paste cards here"
              placeholderTextColor={colors.muted}
              autoCapitalize="none" autoCorrect={false} multiline editable={!busy}
              value={source} onFocus={() => setEditing(true)} onBlur={() => setEditing(false)}
              onChangeText={(value) => { editDraft(); setSource(normalizeLineEndings(value)); }}
            />}
          {checked && errors.length > 0 && <Text accessibilityLiveRegion="polite" style={styles.error}>
            Fix {cardCount(errors.length)} before importing.
          </Text>}
        </View>
        {checked && parsed.error && <Message error>{parsed.error}</Message>}
        {message && <Message error>{message}</Message>}
        <Action label={busy ? 'Loading preview…' : 'Preview import'} disabled={busy} onPress={() => { void preview(); }} />
      </> : <>
        <Text accessibilityRole="header" style={styles.title}>Review import</Text>
        <Text style={styles.body}>{cardCount(incoming.length)} to add to {topic?.name}.</Text>
        {removals.length > 0 && <Message>{cardCount(removals.length)} will be removed from the selected topic.</Message>}
        {groups.map((group) => <View key={group.key} style={[styles.panel, { borderColor: colors.warning }]}>
          <Text style={[styles.section, { color: colors.warning }]}>Matching term</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {group.cards.map((card) => {
              const key = matchKey(card);
              const isRemoved = removed.has(key);
              const isLastKept = !isRemoved && group.cards.filter((match) => !removed.has(matchKey(match))).length === 1;
              return <View key={key} style={[styles.panel, {
                width: '48%', gap: 8, padding: 10,
                backgroundColor: isRemoved ? colors.background : colors.warningLight,
              }]}>
                <Text style={styles.label}>{card.source === 'saved' ? 'Saved card' : `Incoming card ${card.id}`}</Text>
                <Text style={styles.section}>{card.term}</Text>
                <Text style={[styles.body, { flexGrow: 1 }]}>{card.definition}</Text>
                <Action
                  label={isRemoved ? 'Keep this card' : 'Remove this card'}
                  secondary disabled={busy || isLastKept} onPress={() => toggleRemoval(key)}
                />
              </View>;
            })}
          </View>
        </View>)}
        {exactDuplicates && <Message error>Choose which exact duplicates to remove before importing.</Message>}
        {message && <Message error>{message}</Message>}
        <Action
          label={busy ? 'Saving…' : 'Confirm import'}
          disabled={busy || exactDuplicates}
          onPress={() => { void confirm(); }}
        />
        <Action label="Edit import" secondary disabled={busy} onPress={editDraft} />
      </>}
    </ScrollView>
    <Modal visible={choosingTopic} animationType="slide" onRequestClose={() => setChoosingTopic(false)}>
      <SafeAreaView style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" style={styles.title}>Choose a topic</Text>
          <Action label="Cancel" secondary onPress={() => setChoosingTopic(false)} />
          {topicResult && 'error' in topicResult && <Message error>Could not load topics.</Message>}
          <View style={[styles.panel, { paddingVertical: 2, gap: 0 }]}>
            {topics.map((topic, index) => <Pressable
              key={topic.id}
              accessibilityRole="button"
              accessibilityState={{ selected: topic.id === topicId }}
              style={[styles.row, { borderTopWidth: index === 0 ? 0 : 1, borderColor: colors.border }]}
              onPress={() => {
                editDraft();
                setTopicId(topic.id);
                setChoosingTopic(false);
              }}
            >
              <Text style={[styles.label, topic.id === topicId && { color: colors.blueText }]}>{topic.name}</Text>
            </Pressable>)}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  </>;
}
