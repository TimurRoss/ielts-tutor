import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { GrammarQuestion } from './grammar';
import { GrammarAIExplanation } from './grammar-ai-explanation';
import { colors, styles } from './ui';

export function GrammarQuestionCard({ question, topic, number, total, answer, grade, setAnswer, checkAnswer }: {
  question: GrammarQuestion; topic: string; number: number; total: number; answer: string; grade: boolean | null;
  setAnswer: (answer: string) => void; checkAnswer: () => void;
}) {
  return <>
    <View style={styles.panel}>
      <Text style={local.eyebrow}>QUESTION {number} OF {total}</Text>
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
    {grade !== null && <GrammarAIExplanation topic={topic}
      difficulty={question.difficulty} question={question} answer={answer} correct={grade} />}
  </>;
}

const local = StyleSheet.create({
  eyebrow: { color: colors.blue, fontSize: 11, letterSpacing: 0.4, fontWeight: '600' },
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
});
