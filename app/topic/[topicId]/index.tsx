import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { findTopic } from '../../../src/topics';
import { Action, cardCount, colors, Loading, Message, styles } from '../../../src/ui';
import { useVocabularyQuery } from '../../../src/use-vocabulary-query';
import { listCards } from '../../../src/vocabulary-db';

export default function Topic() {
  const { topicId, imported } = useLocalSearchParams<{ topicId: string; imported?: string }>();
  const router = useRouter();
  const db = useSQLiteContext();
  const result = useVocabularyQuery(useCallback(() => listCards(db, topicId), [db, topicId]));
  const topic = findTopic(topicId);
  if (!topic) return <View style={styles.content}><Message error>Topic not found.</Message></View>;
  const cards = result && 'data' in result ? result.data : [];

  return <>
    <Stack.Screen options={{ title: 'Topic' }} />
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={cards}
      keyExtractor={(card) => String(card.id)}
      ListHeaderComponent={<View style={{ gap: 14 }}>
        <Text accessibilityRole="header" style={styles.title}>{topic.name}</Text>
        {result && 'data' in result && <Text style={styles.body}>{cardCount(cards.length)}</Text>}
        <Action label="Import cards" onPress={() => router.push({ pathname: '/import', params: { topicId } })} />
        {imported === 'yes' && <Message>Import complete.</Message>}
        {!result && <Loading />}
        {result && 'error' in result && <Message error>Could not load cards.</Message>}
        {result && 'data' in result && cards.length === 0 && <Message>No cards in this topic yet.</Message>}
      </View>}
      renderItem={({ item }) => <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/card/[id]', params: { id: String(item.id) } })}
        style={({ pressed }) => [styles.panel, styles.row, pressed && { opacity: 0.7 }]}
      >
        <Text style={[styles.label, styles.rowText]}>{item.term}</Text>
        <Text importantForAccessibility="no" style={[styles.body, { fontSize: 22 }]}>›</Text>
      </Pressable>}
    />
  </>;
}
