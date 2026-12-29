import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Action, cardCount, Loading, Message, styles } from '../../../src/ui';
import { hasSuggestedWords } from '../../../src/suggested-words';
import { useVocabularyQuery } from '../../../src/use-vocabulary-query';
import { getVocabularyTopic, listCards } from '../../../src/vocabulary-db';

export default function Topic() {
  const { topicId, imported, suggested } = useLocalSearchParams<{ topicId: string; imported?: string; suggested?: string }>();
  const router = useRouter();
  const db = useSQLiteContext();
  const result = useVocabularyQuery(useCallback(async () => {
    const [topic, cards] = await Promise.all([getVocabularyTopic(db, topicId), listCards(db, topicId)]);
    return { topic, cards };
  }, [db, topicId]));
  if (!result) return <View style={styles.content}><Loading /></View>;
  if ('error' in result) return <View style={styles.content}><Message error>Could not load the topic.</Message></View>;
  const { topic, cards } = result.data;
  if (!topic) return <View style={styles.content}><Message error>Topic not found.</Message></View>;

  return <>
    <Stack.Screen options={{ title: 'Topic' }} />
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={cards}
      keyExtractor={(card) => String(card.id)}
      ListHeaderComponent={<View style={{ gap: 14 }}>
        <Text accessibilityRole="header" style={styles.title}>{topic.name}</Text>
        <Text style={styles.body}>{cardCount(cards.length)}</Text>
        {hasSuggestedWords(topicId) && <Action label="Suggested Words" onPress={() => router.push({ pathname: '/suggested-words/[topicId]', params: { topicId } })} />}
        <Action label="Import cards" onPress={() => router.push({ pathname: '/import', params: { topicId } })} />
        {imported === 'yes' && <Message>Import complete.</Message>}
        {suggested === 'yes' && <Message>Five words added. Your first review is scheduled for tomorrow.</Message>}
        {cards.length === 0 && <Message>No cards in this topic yet.</Message>}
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
