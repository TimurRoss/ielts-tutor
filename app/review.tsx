import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomNavigation } from '../src/home';
import { defaultVocabularyReviewSettings, isWrittenAnswerCorrect, type VocabularyReviewSettings } from '../src/review';
import { Action, colors, Loading, Message, styles } from '../src/ui';
import { getVocabularyReviewSettings, listDueVocabularyCards, listQuickVocabularyCards, recordQuickVocabularyReview, recordVocabularyReview, saveVocabularyReviewSettings, type VocabularyCard, type VocabularyMistake } from '../src/vocabulary-db';

function Choice<T extends string>({ value, options, onChange }: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return <View style={local.choices}>
    {options.map(option => <Pressable key={option.value} accessibilityRole="button"
      accessibilityState={{ selected: value === option.value }} onPress={() => onChange(option.value)}
      style={({ pressed }) => [local.choice, value === option.value && local.selected, pressed && local.pressed]}>
      <Text style={[styles.label, value === option.value && local.selectedText]}>{option.label}</Text>
    </Pressable>)}
  </View>;
}

export default function Review() {
  const router = useRouter();
  const { start } = useLocalSearchParams<{ start?: string }>();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [queue, setQueue] = useState<VocabularyCard[] | null>(null);
  const [quickReview, setQuickReview] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [savedSettings, setSavedSettings] = useState<VocabularyReviewSettings | null>(null);
  const [draftSettings, setDraftSettings] = useState<VocabularyReviewSettings>(defaultVocabularyReviewSettings);
  const [settingsError, setSettingsError] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const { mode, direction, answerMode } = draftSettings;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [answer, setAnswer] = useState('');
  const [grade, setGrade] = useState<boolean | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const sessionId = useRef('');
  const autoStarted = useRef(false);
  const settingsSavingRef = useRef(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    setQueue(null);
    setSavedSettings(null);
    setQuickReview(false);
    setLoadError(false);
    setStarted(false);
    setSettingsOpen(false);
    setIndex(0);
    setRevealed(false);
    setAnswer('');
    setGrade(null);
    setCorrectCount(0);
    setSaveError(false);
    const now = new Date();
    const loadQueue = async () => {
      const due = await listDueVocabularyCards(db, now);
      if (due.length) return { cards: due, quick: false };
      return { cards: await listQuickVocabularyCards(db, now), quick: true };
    };
    Promise.all([loadQueue(), getVocabularyReviewSettings(db)]).then(([{ cards, quick }, settings]) => {
      if (!active) return;
      setSavedSettings(settings);
      setDraftSettings(settings);
      setSettingsError(false);
      setQuickReview(quick && cards.length > 0);
      setQueue(cards);
    }, () => {
      if (active) setLoadError(true);
    });
    return () => { active = false; };
  }, [db, attempt]));

  useEffect(() => {
    if (start === '1' && queue?.length && savedSettings && !autoStarted.current) {
      autoStarted.current = true;
      sessionId.current = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setStarted(true);
    }
  }, [start, queue, savedSettings]);

  async function saveSettings() {
    if (settingsSavingRef.current) return;
    settingsSavingRef.current = true;
    setSettingsSaving(true);
    setSettingsError(false);
    try {
      await saveVocabularyReviewSettings(db, draftSettings);
      setSavedSettings(draftSettings);
      setSettingsOpen(false);
    } catch {
      setSettingsError(true);
    } finally {
      settingsSavingRef.current = false;
      setSettingsSaving(false);
    }
  }

  const card = queue?.[index];
  const meaningFirst = mode === 'written' || direction === 'meaning-first' || (direction === 'mixed' && index % 2 === 1);

  async function saveReview(correct: boolean) {
    if (!card || !queue || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      const finishing = index + 1 === queue.length;
      const mistake: VocabularyMistake | undefined = correct ? undefined : {
        id: `vocabulary:${sessionId.current}:${card.id}`,
        topicId: card.topicId,
        prompt: meaningFirst ? card.definition : card.term,
        answer: mode === 'written' ? answer : null,
        correction: meaningFirst ? card.term : card.definition,
      };
      if (quickReview) {
        await recordQuickVocabularyReview(db, card.id, correct, new Date(), finishing ? queue.map(item => item.id) : undefined, mistake);
      } else {
        await recordVocabularyReview(db, card.id, correct, new Date(), finishing ? queue.map(item => item.id) : undefined, mistake);
      }
      if (correct) setCorrectCount(count => count + 1);
      setIndex(current => current + 1);
      setRevealed(false);
      setAnswer('');
      setGrade(null);
    } catch {
      setSaveError(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function checkAnswer() {
    if (!card || !answer.trim()) return;
    setGrade(isWrittenAnswerCorrect(answer, card.term, answerMode));
    setRevealed(true);
  }

  if (!queue || !started) return <View style={[styles.screen, { paddingTop: insets.top }]}>
    <View style={local.header}>
      <View style={local.headerText}>
        <Text accessibilityRole="header" style={local.heading}>Review Words</Text>
        {queue && <Text style={local.caption}>{quickReview ? '0 words due' : `${queue.length} ${queue.length === 1 ? 'word' : 'words'} due`}</Text>}
      </View>
      {savedSettings && <Pressable accessibilityRole="button" accessibilityLabel="Review settings" disabled={settingsSaving}
        accessibilityState={{ expanded: settingsOpen }} style={local.roundButton}
        onPress={() => {
          setDraftSettings(savedSettings);
          setSettingsError(false);
          setSettingsOpen(value => !value);
        }}>
        <Text style={local.headerIcon}>⚙</Text>
      </Pressable>}
    </View>
    <FlatList style={local.list} contentContainerStyle={local.queueContent} data={queue ?? []}
      keyExtractor={item => String(item.id)}
      ListHeaderComponent={quickReview || settingsOpen ? <View style={local.queueIntro}>
        {quickReview && <Message>Nothing is due. Complete a quick review of learned cards to count today's review.</Message>}
        {settingsOpen && <View style={styles.panel}>
          <Text style={styles.section}>Review mode</Text>
          <Choice value={mode} onChange={value => setDraftSettings(current => ({ ...current, mode: value }))} options={[
            { value: 'flip', label: 'Flashcards' }, { value: 'written', label: 'Written' },
          ]} />
          {mode === 'flip' ? <>
            <Text style={styles.label}>Card direction</Text>
            <Choice value={direction} onChange={value => setDraftSettings(current => ({ ...current, direction: value }))} options={[
              { value: 'term-first', label: 'Term first' },
              { value: 'meaning-first', label: 'Meaning first' },
              { value: 'mixed', label: 'Mixed' },
            ]} />
          </> : <>
            <Text style={styles.label}>Answer checking</Text>
            <Choice value={answerMode} onChange={value => setDraftSettings(current => ({ ...current, answerMode: value }))} options={[
              { value: 'strict', label: 'Strict' }, { value: 'lenient', label: 'Lenient' },
            ]} />
            <Text style={styles.body}>{answerMode === 'strict'
              ? 'Match the spelling, capitalization and punctuation.'
              : 'Capitalization and final punctuation are flexible. Longer single words can have one typo.'}</Text>
          </>}
          {settingsError && <Message error>Could not save your settings. Please try again.</Message>}
          <Action label="Save" disabled={settingsSaving} onPress={() => void saveSettings()} />
        </View>}
      </View> : undefined}
      ListEmptyComponent={loadError ? <>
        <Message error>Could not load the review queue.</Message>
        <Action label="Try again" onPress={() => setAttempt(value => value + 1)} />
      </> : queue ? <Message>No learned cards yet. Open a flashcard in Library and mark it as learned to start reviewing.</Message> : <Loading />}
      renderItem={({ item }) => <View style={[styles.panel, local.queueCard]}>
        <Text style={local.queueTerm}>{item.term}</Text>
        <Text style={local.caption}>{item.definition}</Text>
      </View>}
    />
    {!!queue?.length && <View style={local.footer}>
      <Action label={`${quickReview ? 'Start quick review' : 'Start review'} · ${queue.length} ${queue.length === 1 ? 'word' : 'words'}`} onPress={() => {
        if (settingsSavingRef.current || !savedSettings) return;
        autoStarted.current = true;
        setDraftSettings(savedSettings);
        setSettingsOpen(false);
        sessionId.current = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        setStarted(true);
      }} />
    </View>}
    <BottomNavigation activeTab="Review" onToday={() => router.dismissTo('/')}
      onLibrary={() => router.replace('/library')} onProfile={() => router.replace('/profile')} />
  </View>;

  function returnToQueue() {
    if (!savingRef.current) setAttempt(value => value + 1);
  }

  return <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
    <View style={[local.header, local.sessionHeader]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close review session" disabled={saving}
        onPress={returnToQueue} style={[local.roundButton, local.close]}>
        <Text style={local.headerIcon}>×</Text>
      </Pressable>
      <Text accessibilityRole="header" style={local.sessionTitle}>Review session</Text>
    </View>
    {card && <View style={local.progressBlock}>
      <View style={local.progress}><View style={[local.progressFill, { width: `${(index + 1) / queue.length * 100}%` }]} /></View>
      <Text style={local.caption}>Card {index + 1} of {queue.length}</Text>
    </View>}
    <ScrollView style={local.list} contentContainerStyle={local.sessionContent} keyboardShouldPersistTaps="handled">
      {card ? <>
        <View style={[styles.panel, local.card]}>
          <Text style={local.prompt}>{meaningFirst ? card.definition : card.term}</Text>
          {revealed ? <View style={local.answerPanel}>
            <Text style={local.caption}>{meaningFirst ? 'Term' : 'Meaning'}</Text>
            <Text style={[local.answer, mode === 'written' && grade === false && local.correctAnswer]}>{meaningFirst ? card.term : card.definition}</Text>
            {mode === 'written' && grade === false && <>
              <Text style={local.submittedAnswer}>{answer}</Text>
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveReview(true)} style={local.override}>
                <Text style={local.overrideText}>I got it right</Text>
              </Pressable>
            </>}
          </View> : <Text style={local.caption}>{meaningFirst ? 'Recall the term' : 'Recall the meaning'}</Text>}
        </View>
        {mode === 'written' && !revealed && <TextInput accessibilityLabel="Your answer" placeholder="Enter the term"
          value={answer} onChangeText={setAnswer} autoCapitalize="none" autoCorrect={false} style={styles.input}
          onSubmitEditing={checkAnswer} />}
        {mode === 'written' && grade !== null && <Message error={!grade}>{grade ? 'Correct answer.' : 'Incorrect answer.'}</Message>}
        {saveError && <Message error>Could not save your review. Please try again.</Message>}
      </> : <>
        <Text accessibilityRole="header" style={local.resultTitle}>Session complete</Text>
        <View style={local.stats}>
          {[
            { amount: queue.length, label: 'Reviewed', color: colors.text },
            { amount: correctCount, label: 'Got it', color: '#16835A' },
            { amount: queue.length - correctCount, label: 'Missed', color: colors.warning },
          ].map(stat => <View key={stat.label} style={[styles.panel, local.stat]}>
            <Text style={[local.queueTerm, { color: stat.color }]}>{stat.amount}</Text>
            <Text style={local.caption}>{stat.label}</Text>
          </View>)}
        </View>
        <Message>{quickReview ? 'Review complete for today. Missed cards may return sooner.' : 'Missed cards return at a shorter interval.'}</Message>
      </>}
    </ScrollView>
    <View style={local.footer}>
      {!card ? <Action label="Back to Review Words" onPress={returnToQueue} /> : mode === 'written' ? (
        grade === null ? <Action label="Check answer" disabled={!answer.trim()} onPress={checkAnswer} /> :
          <Action label="Continue" disabled={saving} onPress={() => void saveReview(grade)} />
      ) : revealed ? <>
        <View style={local.choices}>
          <View style={local.action}><Action label="I got it wrong" secondary disabled={saving} onPress={() => void saveReview(false)} /></View>
          <View style={local.action}><Action label="I remembered" disabled={saving} onPress={() => void saveReview(true)} /></View>
        </View>
      </> : <Action label="Reveal answer" onPress={() => setRevealed(true)} />}
    </View>
  </View>;
}

const font = { fontFamily: 'Inter' } as const;

const local = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, minHeight: 64, gap: 12 },
  headerText: { flex: 1 },
  heading: { ...font, color: colors.text, fontSize: 22, fontWeight: '700' },
  roundButton: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  headerIcon: { color: colors.muted, fontSize: 22 },
  list: { flex: 1 },
  queueContent: { padding: 20, paddingTop: 10, gap: 10 },
  queueIntro: { gap: 10 },
  queueCard: { minHeight: 84, justifyContent: 'center', gap: 4, padding: 12 },
  queueTerm: { ...font, color: colors.text, fontSize: 17, fontWeight: '600' },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16, gap: 8 },
  sessionHeader: { justifyContent: 'center' },
  close: { position: 'absolute', left: 20 },
  sessionTitle: { ...font, color: colors.text, fontSize: 15, fontWeight: '600' },
  progressBlock: { paddingHorizontal: 20, gap: 6 },
  sessionContent: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 14 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.border, justifyContent: 'center' },
  selected: { backgroundColor: colors.blueLight, borderColor: colors.blue },
  selectedText: { color: colors.blueText },
  pressed: { opacity: 0.7 },
  progress: { height: 5, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.blue },
  card: { minHeight: 180, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16, boxShadow: '0px 10px 24px rgba(16, 24, 40, 0.06)' },
  caption: { ...font, color: colors.muted, fontSize: 12, lineHeight: 17 },
  center: { textAlign: 'center' },
  prompt: { ...font, color: colors.text, fontSize: 28, fontWeight: '700', textAlign: 'center' },
  answerPanel: { alignSelf: 'stretch', backgroundColor: colors.background, borderRadius: 14, padding: 12, gap: 5 },
  answer: { ...font, color: colors.text, fontSize: 18, fontWeight: '500' },
  correctAnswer: { color: '#16835A' },
  submittedAnswer: { ...font, color: '#000000', fontSize: 18 },
  override: { alignSelf: 'flex-start', paddingVertical: 6 },
  overrideText: { ...font, color: colors.blueText, fontSize: 13, fontWeight: '600' },
  resultTitle: { ...font, color: colors.text, fontSize: 24, fontWeight: '700', textAlign: 'center' },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, alignItems: 'center', padding: 8, gap: 2 },
  action: { flex: 1 },
});
