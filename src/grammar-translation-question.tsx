import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Text, TextInput, View } from 'react-native';
import { assessTranslation, type TranslationExercise, type TranslationResult } from './arena';
import { loadArenaSettings } from './arena-settings-store';
import type { Difficulty } from './grammar';
import { earnsTranslationPoint } from './grammar-test-translation';
import { Action, Message, styles } from './ui';
import { useArenaRequest } from './use-arena-request';

type Props = {
  topic: string;
  level: Difficulty;
  question: TranslationExercise;
  index: number;
  total: number;
  onContinue: (result: TranslationResult) => void;
  scored?: { saving: boolean; saveError: boolean };
};

export function GrammarTranslationQuestion({ topic, level, question, index, total, onContinue, scored }: Props) {
  const router = useRouter();
  const [answer, setAnswer] = useState('');
  const grading = useArenaRequest<TranslationResult>();
  const assessment = grading.result;
  const lastQuestion = index + 1 === total;
  const continueLabel = scored
    ? scored.saving ? 'Saving…' : lastQuestion ? 'Finish session' : 'Continue'
    : lastQuestion ? 'Done' : 'Next translation';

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
      <Text style={styles.body}>{index + 1} of {total} · {scored ? 'AI-graded question' : 'Unscored practice'}</Text>
      <Text accessibilityRole="header" style={styles.section}>Translate into English</Text>
      <Text style={styles.label}>{question.source}</Text>
      <Text style={styles.body}>Target grammar: {question.targetGrammar}</Text>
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
    {assessment && <View style={styles.panel} accessibilityLiveRegion="polite">
      <Text style={styles.section}>{scored ? (earnsTranslationPoint(assessment) ? '1 point earned' : '0 points earned') : 'AI feedback'}</Text>
      <Text style={styles.body}>Meaning: {assessment.meaning}</Text>
      <Text style={styles.body}>Target grammar: {assessment.grammar}</Text>
      <Text style={styles.body}>English: {assessment.english}</Text>
      <Text style={styles.body}>{assessment.feedback}</Text>
      <Text style={styles.label}>Possible translation</Text>
      <Text style={styles.body}>{assessment.correction}</Text>
      {scored?.saveError && <Message error>Could not save this session. Try again to finish.</Message>}
      <Action label={continueLabel} disabled={scored?.saving} onPress={() => onContinue(assessment)} />
    </View>}
  </>;
}
