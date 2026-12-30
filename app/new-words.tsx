import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Action, colors, Loading, Message, styles } from '../src/ui';
import { useVocabularyQuery } from '../src/use-vocabulary-query';
import { listCards, newWordsTopicId } from '../src/vocabulary-db';

export default function NewWords() {
  const db = useSQLiteContext();
  const router = useRouter();
  const result = useVocabularyQuery(useCallback(() => listCards(db, newWordsTopicId), [db]));
  const cards = result && 'data' in result ? result.data : [];

  return <FlatList style={styles.screen} contentContainerStyle={styles.content} data={cards} keyExtractor={card => String(card.id)}
    ListHeaderComponent={<Action label="Add cards" onPress={() => router.push({ pathname: '/quick-capture', params: { fromInbox: '1' } })} />}
    ListEmptyComponent={!result ? <Loading /> : 'error' in result ? <Message error>Could not load New Words.</Message>
      : <Message>New cards will appear here until you move them to a topic.</Message>}
    renderItem={({ item }) => <View style={[styles.panel, styles.row]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${item.term}`} style={styles.rowText}
        onPress={() => router.push({ pathname: '/card/[id]', params: { id: String(item.id) } })}>
        <Text style={styles.label}>{item.term}</Text>
        <Text style={styles.body}>{item.definition}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Move ${item.term} to a topic`}
        onPress={() => router.push({ pathname: '/move-new-word/[id]', params: { id: String(item.id) } })}
        style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
          backgroundColor: colors.blueLight, opacity: pressed ? 0.75 : 1 })}>
        <Text style={[styles.section, { color: colors.blueText }]}>→</Text>
      </Pressable>
    </View>} />;
}
