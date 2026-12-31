import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Text, TextInput, View } from 'react-native';
import { assessTranslation, type TranslationExercise, type TranslationResult } from './arena';
import { loadArenaSettings } from './arena-settings-store';
import type { Difficulty } from './grammar';
import { earnsTranslationPoint } from './grammar-test-translation';
import { scoreTranslation, translationPointsPerAnswer, type TranslationPracticeHints } from './translation-practice';
import { Action, Message, styles } from './ui';
import { useArenaRequest } from './use-arena-request';

type Props = {
  topic: string;
  level: Difficulty;
  question: TranslationExercise;
  index: number;
  total: number;
  onContinue: (result: TranslationResult, answer: string) => void;
  practiceHints?: TranslationPracticeHints;
  scored?: boolean;
  review?: boolean;
  saving?: boolean;
  saveError?: boolean;
};

export function GrammarTranslationQuestion({ topic, level, question, index, total, onContinue, practiceHints, scored = false, review = false, saving = false, saveError = false }: Props) {
  const router = useRouter();
  const [answer, setAnswer] = useState('');
  const grading = useArenaRequest<TranslationResult>();
  const assessment = grading.result;
  const points = assessment && scoreTranslation(assessment);
  const showTarget = !!scored || practiceHints?.showTarget;
  const lastQuestion = index + 1 === total;
  const continueLabel = saving ? 'Saving…' : lastQuestion ? 'Finish session' : scored || review ? 'Continue' : 'Next translation';

  function checkTranslation() {
    if (!answer.trim() || grading.busy || assessment) return;
    Keyboard.dismiss();
    void grading.run(async signal => assessTranslation(await loadArenaSettings(), {
      topic, difficulty: level, targetGrammar: question.targetGrammar, source: question.source,
      learnerTranslation: answer.trim(), referenceTranslations: question.references,
    }, signal));
  }

  return <>
    <View style={styles.panel}>
      <Text style={styles.label}>{topic} · {level === 'medium' ? 'Medium' : 'Hard'}</Text>
      <Text style={styles.body}>{index + 1} of {total} · {scored ? 'AI-graded question' : review ? 'Grammar review' : 'Translation practice'}</Text>
      <Text accessibilityRole="header" style={styles.section}>Translate into English</Text>
      <Text style={styles.label}>{question.source}</Text>
      {showTarget && <Text style={styles.body}>Target grammar: {question.targetGrammar}</Text>}
      {practiceHints?.showHint && question.hint && <Text style={styles.body}>Hint: {question.hint}</Text>}
      <TextInput accessibilityLabel="Your English translation" placeholder="Write your English translation"
        value={answer} onChangeText={setAnswer} editable={!grading.busy && !assessment} multiline maxLength={1500}
        style={[styles.input, { minHeight: 96, textAlignVertical: 'top' }]} />
      {!assessment && <Action label={grading.busy ? 'Checking translation…' : grading.error ? 'Retry translation check' : 'Check translation'}
        disabled={!answer.trim() || grading.busy} onPress={checkTranslation} />}
      {grading.error && <>
        <Message error>{grading.error}</Message>
        <Action label="Open Settings" secondary onPress={() => router.push('/settings')} />
      </>}
    </View>
    {assessment && points && <View style={styles.panel} accessibilityLiveRegion="polite">
      <Text style={styles.section}>{scored ? (earnsTranslationPoint(assessment) ? '1 point earned' : '0 points earned') : `Translation score: ${points.total}/${translationPointsPerAnswer}`}</Text>
      {!showTarget && <Text style={styles.body}>Target grammar: {question.targetGrammar}</Text>}
      <Text style={styles.body}>Meaning: {points.meaning}/2</Text>
      <Text style={styles.body}>Target grammar: {points.grammar}/2</Text>
      <Text style={styles.body}>Other grammar: {points.english}/2</Text>
      <Text style={styles.body}>Word choice: {points.vocabulary}/2</Text>
      <Text style={styles.body}>{assessment.feedback}</Text>
      <Text style={styles.label}>Possible translation</Text>
      <Text style={styles.body}>{assessment.correction}</Text>
      {saveError && <Message error>Could not save this session. Try again to finish.</Message>}
      <Action label={continueLabel} disabled={saving} onPress={() => onContinue(assessment, answer.trim())} />
    </View>}
  </>;
}
