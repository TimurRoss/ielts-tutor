import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { askArenaExplanation } from './arena';
import { loadArenaSettings } from './arena-settings-store';
import type { Difficulty, GrammarQuestion } from './grammar';
import { Action, Message, styles } from './ui';
import { useArenaRequest } from './use-arena-request';

export function GrammarAIExplanation({ topic, difficulty, question, answer, correct }: {
  topic: string; difficulty: Difficulty; question: GrammarQuestion; answer: string; correct: boolean;
}) {
  const ai = useArenaRequest<string>();
  const router = useRouter();
  return <View style={styles.panel}>
    {ai.result ? <>
      <Text style={styles.label}>AI explanation</Text>
      <Text style={styles.body} accessibilityLiveRegion="polite">{ai.result}</Text>
    </> : <Action label={ai.busy ? 'Asking AI…' : ai.error ? 'Retry Ask AI' : 'Ask AI'} secondary disabled={ai.busy}
      onPress={() => void ai.run(async signal => askArenaExplanation(await loadArenaSettings(), {
        topic, difficulty, question: question.prompt, cue: question.cue, options: question.options,
        learnerAnswer: answer, authoredAnswer: question.answer, alternatives: question.alternatives,
        authoredExplanation: question.explanation, correct,
      }, signal))} />}
    {ai.error && <>
      <Message error>{ai.error}</Message>
      <Action label="Open Settings" secondary onPress={() => router.push('/settings')} />
    </>}
  </View>;
}
