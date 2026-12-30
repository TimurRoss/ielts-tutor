import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GrammarCatalog } from '../src/grammar-catalog';
import { BottomNavigation } from '../src/home';
import { customTopicIcon, topicIcons } from '../src/topic-icons';
import { Action, Loading, Message } from '../src/ui';
import { useVocabularyQuery } from '../src/use-vocabulary-query';
import { createVocabularyTopic, getVocabularyTopics, listTopicCounts, moveVocabularyTopic, newWordsTopicId } from '../src/vocabulary-db';

function Icon({ source, width, height, tintColor }: {
  source: ImageSourcePropType;
  width: number;
  height: number;
  tintColor?: string;
}) {
  return <Image accessible={false} source={source} resizeMode="contain" style={{ width, height, tintColor }} />;
}

export default function Vocabulary() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const [tab, setTab] = useState<'vocabulary' | 'grammar'>('vocabulary');
  const [revision, setRevision] = useState(0);
  const result = useVocabularyQuery(useCallback(async () => {
    const [topics, counts] = await Promise.all([getVocabularyTopics(db), listTopicCounts(db)]);
    return { topics, counts };
  }, [db, revision]));
  const topics = result && 'data' in result ? result.data.topics : [];
  const counts = new Map(result && 'data' in result ? result.data.counts.map(({ topicId, count }) => [topicId, count]) : []);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [managing, setManaging] = useState(false);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const filteredTopics = topics.filter(topic => topic.name.toLowerCase().includes(query.trim().toLowerCase()));

  async function addTopic() {
    if (busy || !newName.trim()) return;
    setBusy(true);
    setError(undefined);
    try {
      await createVocabularyTopic(db, newName.trim());
      setNewName('');
      setRevision(value => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the topic.');
    } finally {
      setBusy(false);
    }
  }

  async function moveTopic(id: string, direction: 'up' | 'down') {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await moveVocabularyTopic(db, id, direction);
      setRevision(value => value + 1);
    } catch {
      setError('Could not move the topic. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function toggleManage() {
    setManaging(value => !value);
    setSearchOpen(false);
    setQuery('');
    setError(undefined);
  }

  function selectTab(value: 'vocabulary' | 'grammar') {
    setTab(value);
    setManaging(false);
    setSearchOpen(false);
    setQuery('');
  }

  function toggleSearch() {
    setSearchOpen(!searchOpen);
    setQuery('');
  }

  return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={styles.header}>
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.title}>Library</Text>
        <Text style={styles.subtitle}>Vocabulary and grammar</Text>
      </View>
      <View style={styles.headerActions}>
        {tab === 'vocabulary' && <Pressable accessibilityRole="button" disabled={busy} onPress={toggleManage} style={styles.manageButton}>
          <Text style={styles.manageText}>{managing ? 'Done' : 'Manage'}</Text>
        </Pressable>}
        {!managing && <Pressable accessibilityRole="button" accessibilityLabel={searchOpen ? 'Close search' : 'Search library'}
          onPress={toggleSearch} style={({ pressed }) => [styles.searchButton, pressed && styles.pressed]}>
          <Icon source={require('../assets/library/search.png')} width={14.64} height={14.64} />
        </Pressable>}
      </View>
    </View>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      {searchOpen && <TextInput accessibilityLabel="Search topics" placeholder="Search topics" autoFocus
        placeholderTextColor="#5D6B82" value={query} onChangeText={setQuery} style={styles.searchInput} />}
      <View style={styles.tabs}>
        <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === 'vocabulary' }}
          onPress={() => selectTab('vocabulary')} style={tab === 'vocabulary' ? styles.selectedTab : styles.tab}>
          <Icon source={require('../assets/library/books.png')} width={12} height={12.5} tintColor={tab === 'vocabulary' ? '#2563EB' : '#5D6B82'} />
          <Text style={tab === 'vocabulary' ? styles.selectedTabText : styles.tabText}>Vocabulary</Text>
        </Pressable>
        <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === 'grammar' }}
          onPress={() => selectTab('grammar')} style={tab === 'grammar' ? styles.selectedTab : styles.tab}>
          <Icon source={require('../assets/library/article.png')} width={13} height={11} tintColor={tab === 'grammar' ? '#2563EB' : '#5D6B82'} />
          <Text style={tab === 'grammar' ? styles.selectedTabText : styles.tabText}>Grammar topics</Text>
        </Pressable>
      </View>
      {tab === 'grammar' ? <GrammarCatalog search={query} /> : <>
        {managing && <View style={styles.managePanel}>
          <Text accessibilityRole="header" style={styles.categoryName}>Manage topics</Text>
          <Text style={styles.wordCount}>Add a vocabulary topic or change the order of the catalog.</Text>
          <TextInput accessibilityLabel="New topic name" placeholder="New topic name" value={newName}
            onChangeText={setNewName} editable={!busy} style={styles.searchInput} />
          <Action label="Add topic" disabled={busy || !newName.trim()} onPress={() => { void addTopic(); }} />
        </View>}
        {error && <Message error>{error}</Message>}
        {!result && <Loading />}
        {result && 'error' in result && <Message error>Could not load vocabulary topics.</Message>}
        {result && 'data' in result && filteredTopics.length === 0 && (managing || !'new words'.includes(query.trim().toLowerCase())) && <Message>No topics found.</Message>}
        <View style={styles.list}>
          {!managing && 'new words'.includes(query.trim().toLowerCase()) && <Pressable accessibilityRole="button"
            onPress={() => router.push('/new-words')} style={({ pressed }) => [styles.category, pressed && styles.pressed]}>
            <View style={[styles.iconTile, { backgroundColor: customTopicIcon.background }]}>
              <Icon source={customTopicIcon.source} width={customTopicIcon.width} height={customTopicIcon.height} />
            </View>
            <View style={styles.categoryText}>
              <Text style={styles.categoryName}>New Words</Text>
              <Text style={styles.wordCount}>{counts.get(newWordsTopicId) ?? 0} to sort</Text>
            </View>
            <View style={styles.caret}>
              <Icon source={require('../assets/library/caret.png')} width={6.75} height={12.37} />
            </View>
          </Pressable>}
          {filteredTopics.map((topic, index) => {
            const icon = topicIcons[topic.id] ?? customTopicIcon;
            const count = counts.get(topic.id) ?? 0;
            if (managing) return <View key={topic.id} style={styles.category}>
              <View style={[styles.iconTile, { backgroundColor: icon.background }]}>
                <Icon source={icon.source} width={icon.width} height={icon.height} />
              </View>
              <View style={styles.categoryText}>
                <Text style={styles.categoryName} numberOfLines={2}>{topic.name}</Text>
                <Text style={styles.wordCount}>{count} {count === 1 ? 'word' : 'words'}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`Move ${topic.name} up`}
                disabled={busy || index === 0} onPress={() => { void moveTopic(topic.id, 'up'); }}
                style={[styles.moveButton, (busy || index === 0) && styles.disabled]}>
                <Text style={styles.manageText}>↑</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`Move ${topic.name} down`}
                disabled={busy || index === filteredTopics.length - 1} onPress={() => { void moveTopic(topic.id, 'down'); }}
                style={[styles.moveButton, (busy || index === filteredTopics.length - 1) && styles.disabled]}>
                <Text style={styles.manageText}>↓</Text>
              </Pressable>
            </View>;
            return <Pressable key={topic.id} accessibilityRole="button"
              onPress={() => router.push({ pathname: '/topic/[topicId]', params: { topicId: topic.id } })}
              style={({ pressed }) => [
                styles.category,
                pressed && styles.pressed,
              ]}>
              <View style={[styles.iconTile, { backgroundColor: icon.background }]}>
                <Icon source={icon.source} width={icon.width} height={icon.height} />
              </View>
              <View style={styles.categoryText}>
                <Text style={styles.categoryName} numberOfLines={2}>{topic.name}</Text>
                {result && 'data' in result && <Text style={styles.wordCount}>{count} {count === 1 ? 'word' : 'words'}</Text>}
              </View>
              <View style={styles.caret}>
                <Icon source={require('../assets/library/caret.png')} width={6.75} height={12.37} />
              </View>
            </Pressable>;
          })}
        </View>
      </>}
    </ScrollView>
    <BottomNavigation activeTab="Library" onToday={() => router.dismissTo('/')} onReview={() => router.navigate('/review')} onProfile={() => router.replace('/profile')} />
  </View>;
}

const font = { fontFamily: 'Inter', includeFontPadding: false } as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F5F7' },
  header: { height: 52, paddingHorizontal: 20, paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titleBlock: { gap: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  manageButton: { minHeight: 40, paddingHorizontal: 10, justifyContent: 'center' },
  manageText: { ...font, color: '#1D4ED8', fontSize: 14, fontWeight: '600' },
  managePanel: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4E7EC', borderRadius: 18, padding: 14, gap: 10 },
  moveButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E9F0FF', borderRadius: 12 },
  disabled: { opacity: 0.4 },
  title: { ...font, color: '#101828', fontSize: 22, lineHeight: 27, fontWeight: '700' },
  subtitle: { ...font, color: '#5D6B82', fontSize: 12, lineHeight: 15 },
  searchButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4E7EC', alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 12 },
  searchInput: { ...font, backgroundColor: '#FFFFFF', color: '#101828', borderWidth: 1, borderColor: '#E4E7EC', borderRadius: 12, paddingHorizontal: 12, minHeight: 42, fontSize: 15 },
  tabs: { height: 42, padding: 4, flexDirection: 'row', backgroundColor: '#E9EDF3', borderRadius: 14, marginBottom: 2 },
  selectedTab: { flex: 1, borderRadius: 10, borderWidth: 1, borderColor: '#E4E7EC', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  selectedTabText: { ...font, color: '#101828', fontSize: 13, lineHeight: 16 },
  tabText: { ...font, color: '#5D6B82', fontSize: 13, lineHeight: 16, fontWeight: '500' },
  list: { gap: 10 },
  category: { height: 72, borderRadius: 18, borderWidth: 1, borderColor: '#E4E7EC', backgroundColor: '#FFFFFF', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconTile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  categoryText: { flex: 1, gap: 2 },
  categoryName: { ...font, color: '#101828', fontSize: 15, lineHeight: 18 },
  wordCount: { ...font, color: '#5D6B82', fontSize: 12, lineHeight: 15 },
  caret: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
