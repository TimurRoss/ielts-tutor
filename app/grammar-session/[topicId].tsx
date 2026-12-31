import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { gradeGrammarAnswer, splitGrammarLesson, summarizeGrammarTest, type Difficulty, type GrammarQuestion, type SessionKind } from '../../src/grammar';
import { loadGrammarSession, saveGrammarSession, type GrammarSessionAnswer } from '../../src/grammar-db';
import { loadArenaSettings } from '../../src/arena-settings-store';
import { GrammarAIExplanation } from '../../src/grammar-ai-explanation';
import { GrammarTranslationQuestion } from '../../src/grammar-translation-question';
import { earnsTranslationPoint } from '../../src/grammar-test-translation';
import { getGrammarLesson } from '../../src/grammar-content';
import type { MistakeDetails } from '../../src/mistakes-db';
import { translationMistake } from '../../src/translation-practice';
import { GrammarLessonView } from '../../src/grammar-lesson-view';
import { Action, colors, Loading, Message, styles } from '../../src/ui';
import { useVocabularyQuery } from '../../src/use-vocabulary-query';

type Session = NonNullable<Awaited<ReturnType<typeof loadGrammarSession>>>;
type Phase = 'lesson' | 'examples' | 'recap' | 'practice' | 'results';

function createSessionId() {
  return `grammar-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function formatElapsed(start: number) {
  const seconds = Math.floor((Date.now() - start) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function GrammarSessionRoute() {
  const params = useLocalSearchParams<{ topicId?: string; difficulty?: string; kind?: string }>();
  const router = useRouter();
  const valid = typeof params.topicId === 'string'
    && (params.difficulty === 'medium' || params.difficulty === 'hard')
    && (params.kind === 'lesson' || params.kind === 'follow-up');

  if (!valid) return <View style={[styles.screen, styles.content]}>
    <Message error>This grammar session is unavailable.</Message>
    <Action label="Go back" onPress={() => router.back()} />
  </View>;

  return <GrammarSession key={`${params.topicId}-${params.difficulty}-${params.kind}`}
    topicId={params.topicId!} difficulty={params.difficulty as Difficulty} kind={params.kind as SessionKind} />;
}

function GrammarSession({ topicId, difficulty, kind }: { topicId: string; difficulty: Difficulty; kind: SessionKind }) {
  const router = useRouter();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<Session | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<Phase>(kind === 'lesson' ? 'lesson' : 'practice');
  const [theoryPage, setTheoryPage] = useState(0);
  const [includeTranslation, setIncludeTranslation] = useState(false);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [grade, setGrade] = useState<boolean | null>(null);
  const [answers, setAnswers] = useState<GrammarSessionAnswer[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const savingRef = useRef(false);
  const advancingRef = useRef(false);
  const sessionId = useRef(createSessionId());
  const startedAt = useRef(Date.now());
  const [elapsed, setElapsed] = useState('0:00');
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    advancingRef.current = false;
  }, [phase, index]);

  useEffect(() => {
    let active = true;
    setLoadError(false);
    setUnavailable(false);
    setSession(null);
    loadGrammarSession(db, topicId, difficulty, kind).then(result => {
      if (!active) return;
      if (!result) {
        setUnavailable(true);
        return;
      }
      if (!result.questions.length) {
        setLoadError(true);
        return;
      }
      setSession(result);
    }, () => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [db, topicId, difficulty, kind, attempt]);

  const questions = phase === 'recap' ? session?.recap ?? [] : session?.questions ?? [];
  const question: GrammarQuestion | undefined = questions[index];
  const slot = session?.testTranslation;
  const arenaReady = useVocabularyQuery(useCallback(async () => !!slot && !!(await loadArenaSettings()).key, [slot]));
  const translation = phase === 'practice' && includeTranslation && slot?.offlineId === question?.id ? slot?.exercise : undefined;

  function moveTo(nextPhase: Phase, nextIndex = 0) {
    setPhase(nextPhase);
    setIndex(nextIndex);
    setAnswer('');
    setGrade(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  function openTheory(page: number) {
    setTheoryPage(page);
    moveTo('lesson');
  }

  function retryTest() {
    sessionId.current = createSessionId();
    startedAt.current = Date.now();
    setAnswers([]);
    setSaveError(false);
    openTheory(0);
    setAttempt(value => value + 1);
  }

  function startPractice(withTranslation = false) {
    setIncludeTranslation(withTranslation);
    moveTo(session?.recap.length ? 'recap' : 'practice');
  }

  function openTranslationPractice() {
    router.push({ pathname: '/grammar-translation/[topicId]', params: { topicId, difficulty } });
  }

  function checkAnswer() {
    if (!question || !answer.trim() || grade !== null) return;
    Keyboard.dismiss();
    setGrade(gradeGrammarAnswer(question, answer));
  }

  async function continueQuestion(correct = grade, exerciseId = question?.id, translationError?: MistakeDetails) {
    if (!question || !exerciseId || correct === null || savingRef.current || advancingRef.current) return;
    advancingRef.current = true;
    const mistake = translationError ?? (!correct && exerciseId === question.id ? {
      kind: 'grammar' as const, topic: getGrammarLesson(question.topicId)?.title ?? null, difficulty: question.difficulty,
      prompt: question.prompt, answer, correction: question.answer, feedback: question.explanation,
    } : undefined);
    const updated = [...answers, { topicId: question.topicId, exerciseId, correct, mistake }];
    if (phase === 'recap') {
      setAnswers(updated);
      if (index + 1 < questions.length) moveTo('recap', index + 1);
      else moveTo('practice');
      return;
    }
    if (index + 1 < questions.length) {
      setAnswers(updated);
      moveTo('practice', index + 1);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      await saveGrammarSession(db, { id: sessionId.current, topicId, difficulty, kind, answers: updated, passMark: session?.passMark ?? undefined });
      setAnswers(updated);
      setElapsed(formatElapsed(startedAt.current));
      moveTo('results');
    } catch {
      advancingRef.current = false;
      setSaveError(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function close() {
    if (savingRef.current) return;
    if (router.canGoBack()) router.back();
    else router.replace('/library');
  }

  const topicAnswers = answers.filter(item => item.topicId === topicId);
  const correctCount = topicAnswers.filter(item => item.correct).length;
  const lessonParts = session ? splitGrammarLesson(session.lesson.markdown, difficulty) : null;
  const theoryPageCount = lessonParts?.theory.length ?? 1;
  const lastTheoryPage = theoryPage === theoryPageCount - 1;
  const testResult = session?.passMark != null ? summarizeGrammarTest(correctCount, topicAnswers.length, session.passMark) : null;
  const steps = kind === 'follow-up' ? [1, 2] : [1, 2, 3, 4];
  const step = kind === 'follow-up' ? (phase === 'results' ? 2 : 1)
    : phase === 'lesson' ? 1 : phase === 'examples' ? 2 : phase === 'results' ? 4 : 3;
  const stepLabel = phase === 'lesson' ? 'Theory' : phase === 'examples' ? 'Examples'
    : phase === 'results' ? 'Complete' : phase === 'recap' ? 'Quick recap' : 'Practice';
  const translationStart = slot && arenaReady && ('data' in arenaReady && arenaReady.data
    ? <Action label="Start test with AI translation" secondary onPress={() => startPractice(true)} />
    : <Action label="Set up Arena for AI translation" secondary onPress={() => router.push('/settings')} />);

  return <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
    <View style={local.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close grammar session" disabled={saving}
        onPress={close} style={local.close}><Text style={local.closeText}>×</Text></Pressable>
      <Text accessibilityRole="header" style={local.headerTitle}>Grammar session</Text>
    </View>
    {!session ? <View style={local.empty}>
      {loadError ? <><Message error>Could not load this grammar session.</Message>
        <Action label="Try again" onPress={() => setAttempt(value => value + 1)} /></>
        : unavailable ? <><Message>{kind === 'lesson' ? 'Pass the previous topic to unlock this lesson.' : 'This follow-up is no longer due.'}</Message>
          <Action label="Go back" onPress={close} /></> : <Loading />}
    </View> : <>
      <View style={local.progressBlock}>
        <View style={local.progressLabels}>
          <Text style={local.eyebrow}>STEP {step} OF {steps.length} · {stepLabel.toUpperCase()}</Text>
          {phase === 'lesson' && theoryPageCount > 1 && <Text style={local.caption}>Theory {theoryPage + 1} of {theoryPageCount}</Text>}
          {(phase === 'recap' || phase === 'practice') && <Text style={local.caption}>{index + 1} of {questions.length}</Text>}
        </View>
        <View style={local.progress}>{steps.map(part => <View key={part}
          style={[local.progressPart, part <= step && local.progressFill]} />)}</View>
      </View>
      <ScrollView ref={scrollRef} style={local.scroll} contentContainerStyle={local.content} keyboardShouldPersistTaps="handled">
        {phase === 'lesson' ? <>
          <Text accessibilityRole="header" style={local.pageTitle}>{session.lesson.title}</Text>
          <View style={styles.panel}>
            <Text style={local.eyebrow}>THEORY</Text>
            <GrammarLessonView key={theoryPage} markdown={lessonParts?.theory[theoryPage] ?? ''} images={session.lesson.images} />
          </View>
        </> : phase === 'examples' ? <>
          <Text accessibilityRole="header" style={local.pageTitle}>See the difference</Text>
          <View style={styles.panel}>
            <Text style={local.eyebrow}>EXAMPLES</Text>
            <GrammarLessonView markdown={lessonParts?.examples ?? ''} images={session.lesson.images} />
          </View>
          {!!session.lesson.translations?.[difficulty].length &&
            <Action label="Practice English translation" secondary onPress={openTranslationPractice} />}
        </> : phase === 'results' ? <>
          <Text accessibilityRole="header" style={local.pageTitle}>{testResult ? (testResult.passed ? 'Test passed' : 'Test not passed') : 'Session complete'}</Text>
          <View style={styles.panel}>
            <Text style={styles.label}>{session.lesson.title}</Text>
            <View style={local.metrics}>
              <View style={local.metric}><Text style={local.score}>{testResult?.percent ?? (topicAnswers.length ? Math.round(correctCount / topicAnswers.length * 100) : 0)}%</Text>
                <Text style={local.caption}>Accuracy</Text></View>
              <View style={local.metric}><Text style={local.score}>{elapsed}</Text><Text style={local.caption}>Time</Text></View>
              <View style={local.metric}><Text style={local.score}>{correctCount}/{topicAnswers.length}</Text>
                <Text style={local.caption}>Correct</Text></View>
            </View>
            {testResult && <Text style={styles.body}>Pass mark: {session.passMark}% · {testResult.minimumCorrect} of {topicAnswers.length} correct needed</Text>}
            {!testResult && <Text style={styles.body}>Follow-up practice completed.</Text>}
          </View>
          {kind === 'lesson' && !!session.lesson.translations?.[difficulty].length &&
            <Action label="Practice English translation" secondary
              onPress={openTranslationPractice} />}
        </> : translation ? <GrammarTranslationQuestion key={translation.id} topic={session.lesson.title}
          level={difficulty} question={translation} index={index} total={questions.length}
          scored saving={saving} saveError={saveError} onContinue={(assessment, response) => void continueQuestion(earnsTranslationPoint(assessment), translation.id,
            translationMistake(session.lesson.title, difficulty, translation, response, assessment))} />
          : question ? <>
          {phase === 'recap' && <Text style={styles.body}>Refresh a point from a completed lesson.</Text>}
          <View style={styles.panel}>
            <Text style={local.eyebrow}>QUESTION {index + 1} OF {questions.length}</Text>
            <Text accessibilityRole="header" style={local.prompt}>{question.prompt}</Text>
            {question.cue && <View style={local.cue}><Text style={styles.label}>{question.cue}</Text></View>}
            {question.options ? <View style={local.options}>
              {question.options.map((option, optionIndex) => <Pressable key={option} accessibilityRole="button" accessibilityLabel={option}
                accessibilityState={{ selected: answer === option, disabled: grade !== null }} disabled={grade !== null}
                onPress={() => setAnswer(option)} style={[local.option, answer === option && local.selected,
                  grade !== null && option === question.answer && local.correctOption,
                  grade === false && answer === option && local.wrongOption]}>
                <Text style={[local.optionLetter, answer === option && local.letterSelected]}>{String.fromCharCode(65 + optionIndex)}</Text>
                <Text style={[styles.label, local.optionText, answer === option && local.selectedText]}>{option}</Text>
              </Pressable>)}
            </View> : <TextInput accessibilityLabel="Your answer" placeholder="Enter the missing words"
              value={answer} onChangeText={setAnswer} editable={grade === null} autoCapitalize="none" autoCorrect={false}
              style={styles.input} onSubmitEditing={checkAnswer} />}
          </View>
          {grade !== null && <View style={[styles.panel, grade ? local.correctOption : local.incorrect]} accessibilityLiveRegion="polite">
            <Text style={[local.eyebrow, { color: grade ? '#0A5B44' : colors.error }]}>{grade ? 'CORRECT' : 'INCORRECT'}</Text>
            <Text style={[styles.section, { color: grade ? '#0A5B44' : colors.error }]}>{grade ? 'Correct!' : 'Try to remember'}</Text>
            {!grade && <Text style={styles.label}>Answer: {question.answer}</Text>}
            <Text style={styles.body}>{question.explanation}</Text>
          </View>}
          {grade !== null && <GrammarAIExplanation key={`${phase}-${index}-${question.id}`}
            topic={getGrammarLesson(question.topicId)?.title ?? session.lesson.title}
            difficulty={question.difficulty} question={question} answer={answer} correct={grade} />}
          {saveError && <Message error>Could not save this session. Try again to finish.</Message>}
        </> : null}
      </ScrollView>
      {!translation && <View style={local.footer}>
        {phase === 'lesson' ? <>
          {theoryPage > 0 && <Action label="Previous theory page" secondary onPress={() => openTheory(theoryPage - 1)} />}
          {lastTheoryPage && !lessonParts?.examples && translationStart}
          <Action label={!lastTheoryPage ? 'Next theory page' : lessonParts?.examples ? 'Continue to examples' : 'Start practice'}
            onPress={() => {
              if (!lastTheoryPage) openTheory(theoryPage + 1);
              else if (lessonParts?.examples) moveTo('examples');
              else startPractice();
            }} />
        </>
          : phase === 'examples' ? <>
            <Action label="Back to theory" secondary onPress={() => openTheory(theoryPageCount - 1)} />
            {translationStart}
            <Action label="Start practice" onPress={() => startPractice()} />
          </>
          : phase === 'results' ? <>
            {testResult && !testResult.passed && <Action label="Try again" onPress={retryTest} />}
            <Action label="Done" secondary={!!testResult && !testResult.passed} onPress={close} />
          </>
            : grade === null ? <Action label="Check answer" disabled={!answer.trim()} onPress={checkAnswer} />
              : <Action label={saving ? 'Saving…' : phase === 'practice' && index + 1 === questions.length ? 'Finish session' : 'Continue'}
                disabled={saving} onPress={() => void continueQuestion()} />}
      </View>}
    </>}
  </View>;
}

const local = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, minHeight: 56 },
  close: { position: 'absolute', left: 20, width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: colors.muted, fontSize: 26, lineHeight: 30 },
  headerTitle: { color: colors.text, fontSize: 14, fontWeight: '600' },
  pageTitle: { color: colors.text, fontFamily: 'Inter', fontSize: 24, fontWeight: '700' },
  eyebrow: { color: colors.blue, fontSize: 11, letterSpacing: 0.4, fontWeight: '600' },
  caption: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  empty: { flex: 1, justifyContent: 'center', padding: 20, gap: 12 },
  scroll: { flex: 1 },
  content: { padding: 20, paddingTop: 12, paddingBottom: 24, gap: 14 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16, gap: 8 },
  progressBlock: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8, gap: 8 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progress: { flexDirection: 'row', gap: 5 },
  progressPart: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.border },
  progressFill: { backgroundColor: colors.blue },
  prompt: { fontFamily: 'Inter', color: colors.text, fontSize: 22, lineHeight: 30, fontWeight: '700', marginBottom: 6 },
  cue: { alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.blue, backgroundColor: colors.blueLight, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  options: { gap: 8 },
  option: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  optionLetter: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.background, color: colors.muted, textAlign: 'center', textAlignVertical: 'center', fontSize: 12 },
  optionText: { flex: 1, flexShrink: 1 },
  letterSelected: { backgroundColor: colors.blue, color: colors.surface },
  selected: { backgroundColor: colors.blueLight, borderColor: colors.blue },
  selectedText: { color: colors.blueText },
  incorrect: { backgroundColor: colors.errorLight },
  correctOption: { backgroundColor: '#E1F1E9', borderColor: '#A8D9C1' },
  wrongOption: { backgroundColor: colors.errorLight, borderColor: colors.error },
  metrics: { flexDirection: 'row', gap: 8 },
  metric: { flex: 1, gap: 3 },
  score: { color: colors.text, fontSize: 20, fontWeight: '700' },
});
