import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TranslationResult } from '../src/arena';
import { loadArenaSettings } from '../src/arena-settings-store';
import { gradeGrammarAnswer } from '../src/grammar';
import type { GrammarSessionAnswer } from '../src/grammar-db';
import { GrammarQuestionCard } from '../src/grammar-question-card';
import { mixGrammarReview, type GrammarReviewItem } from '../src/grammar-review';
import { loadDueGrammarReview, saveGrammarReview } from '../src/grammar-review-db';
import { GrammarTranslationQuestion } from '../src/grammar-translation-question';
import { translationMistake } from '../src/translation-practice';
import { Action, Loading, Message, styles } from '../src/ui';
import { useVocabularyQuery } from '../src/use-vocabulary-query';

type Queue = { id: string; items: GrammarReviewItem[] };

export default function GrammarReview() {
  const router = useRouter();
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [revision, setRevision] = useState(0);
  const [includeTranslations, setIncludeTranslations] = useState(false);
  const [queue, setQueue] = useState<Queue>();
  const result = useVocabularyQuery(useCallback(async () => {
    const [batches, hasArena] = await Promise.all([
      loadDueGrammarReview(db, true),
      loadArenaSettings().then(settings => !!settings.key, () => false),
    ]);
    return { batches, hasArena };
  }, [db, revision]));

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/library');
  }

  if (queue) return <ActiveReview queue={queue} onDone={close} />;

  const data = result && 'data' in result ? result.data : undefined;
  const batches = data?.batches ?? [];
  const canIncludeTranslations = data?.hasArena && batches.some(batch => batch.questions.some(question => question.type === 'translation'));
  const withTranslations = includeTranslations && !!canIncludeTranslations;
  const selected = batches.map(batch => ({
    ...batch, questions: batch.questions.filter(question => question.type === 'grammar' || withTranslations),
  }));
  const total = selected.reduce((count, batch) => count + batch.questions.length, 0);

  return <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 20 + insets.bottom }]}>
    {!result ? <Loading /> : 'error' in result ? <>
      <Message error>Could not load grammar review.</Message>
      <Action label="Try again" onPress={() => setRevision(value => value + 1)} />
    </> : batches.length ? <>
      <View style={styles.panel}>
        <Text accessibilityRole="header" style={styles.section}>{total} {total === 1 ? 'question' : 'questions'} · {batches.length} {batches.length === 1 ? 'topic' : 'topics'}</Text>
        {canIncludeTranslations && <View style={styles.row}>
          <Text style={[styles.label, styles.rowText]}>Include AI translations</Text>
          <Switch accessibilityLabel="Include AI translations" value={withTranslations} onValueChange={setIncludeTranslations} />
        </View>}
        {!data?.hasArena && <Action label="Set up Arena for AI translations" secondary onPress={() => router.push('/settings')} />}
      </View>
      <Action label="Start grammar review" disabled={!total} onPress={() => setQueue({
        id: `grammar-review-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        items: mixGrammarReview(selected),
      })} />
    </> : <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.section}>No grammar reviews due</Text>
      <Text style={styles.body}>Topics appear here when their next review is due.</Text>
      <Action label="Done" secondary onPress={close} />
    </View>}
  </ScrollView>;
}

function ActiveReview({ queue, onDone }: { queue: Queue; onDone: () => void }) {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [grade, setGrade] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [answers, setAnswers] = useState<Record<string, GrammarSessionAnswer[]>>({});
  const [savedTopics, setSavedTopics] = useState(0);
  const [skippedTopics, setSkippedTopics] = useState(0);
  const advancing = useRef<number | null>(null);
  const current = queue.items[index];
  const total = queue.items.length;

  if (!current) return <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingBottom: 20 + insets.bottom }]}>
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.section}>Grammar review complete</Text>
      <Text style={styles.body}>{Object.values(answers).flat().filter(item => item.correct).length} of {total} correct</Text>
      <Text style={styles.body}>{savedTopics} {savedTopics === 1 ? 'topic' : 'topics'} reviewed</Text>
      {!!skippedTopics && <Text style={styles.body}>Some review dates changed during this session. Reopen the queue to see the current schedule.</Text>}
    </View>
    <Action label="Done" onPress={onDone} />
  </ScrollView>;

  const { batch, question } = current;
  const { topicId, difficulty } = batch.topic;
  const last = index + 1 === total;

  async function advance(response: GrammarSessionAnswer) {
    if (advancing.current === index) return;
    advancing.current = index;
    const topicAnswers = [...(answers[topicId] ?? []), response];
    if (topicAnswers.length === batch.questions.length) {
      setSaving(true);
      setSaveError(false);
      try {
        const saved = await saveGrammarReview(db, `${queue.id}:${topicId}`, batch, topicAnswers);
        if (saved) setSavedTopics(count => count + 1);
        else setSkippedTopics(count => count + 1);
      } catch {
        advancing.current = null;
        setSaveError(true);
        return;
      } finally {
        setSaving(false);
      }
    }
    setAnswers(previous => ({ ...previous, [topicId]: topicAnswers }));
    setAnswer('');
    setGrade(null);
    setIndex(index + 1);
  }

  function checkAnswer() {
    if (question.type !== 'grammar' || grade !== null || !answer.trim()) return;
    Keyboard.dismiss();
    setGrade(gradeGrammarAnswer(question.exercise, answer));
  }

  function continueGrammar() {
    if (question.type !== 'grammar' || grade === null) return;
    const exercise = question.exercise;
    void advance({ topicId, exerciseId: exercise.id, correct: grade, mistake: grade ? undefined : {
      kind: 'grammar', topic: batch.title, difficulty, prompt: exercise.prompt,
      answer, correction: exercise.answer, feedback: exercise.explanation,
    } });
  }

  function continueTranslation(assessment: TranslationResult, response: string) {
    if (question.type !== 'translation') return;
    const mistake = translationMistake(batch.title, difficulty, question.exercise, response, assessment);
    void advance({ topicId, exerciseId: question.exercise.id, correct: !mistake, mistake });
  }

  return <View style={styles.screen}>
    <ScrollView key={index} style={styles.screen} contentContainerStyle={[styles.content, question.type === 'translation' && { paddingBottom: 20 + insets.bottom }]}
      keyboardShouldPersistTaps="handled">
      {question.type === 'translation' ? <GrammarTranslationQuestion topic={batch.title} level={difficulty}
        question={question.exercise} index={index} total={total} onContinue={continueTranslation} review saving={saving} saveError={saveError} />
        : <>
          <Text style={styles.label}>{batch.title} · {difficulty === 'medium' ? 'Medium' : 'Hard'}</Text>
          <GrammarQuestionCard topic={batch.title} question={question.exercise} number={index + 1} total={total}
            answer={answer} grade={grade} setAnswer={setAnswer} checkAnswer={checkAnswer} />
          {saveError && <Message error>Could not save this review. Try again to finish.</Message>}
        </>}
    </ScrollView>
    {question.type === 'grammar' && <View style={[local.footer, { paddingBottom: 12 + insets.bottom }]}>
      {grade === null ? <Action label="Check answer" onPress={checkAnswer} disabled={!answer.trim()} />
        : <Action label={saving ? 'Saving…' : last ? 'Finish session' : 'Continue'} onPress={continueGrammar} disabled={saving} />}
    </View>}
  </View>;
}

const local = StyleSheet.create({ footer: { paddingHorizontal: 20, paddingTop: 8 } });
