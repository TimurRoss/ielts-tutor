import { useMemo, useRef, useState } from 'react';
import { Modal, PanResponder, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import {
  defaultTranslationQuestionCount, minTranslationQuestions, type TranslationPracticeHints,
} from './translation-practice';
import { Action, colors, styles } from './ui';

export function TranslationPracticeSetup({ maxQuestions, onCancel, onStart }: {
  maxQuestions: number;
  onCancel: () => void;
  onStart: (count: number, hints: TranslationPracticeHints) => void;
}) {
  const min = Math.min(minTranslationQuestions, maxQuestions);
  const [count, setCount] = useState(Math.min(defaultTranslationQuestionCount, maxQuestions));
  const [showTarget, setShowTarget] = useState(false);
  const [showHint, setShowHint] = useState(false);

  return <Modal transparent animationType="fade" onRequestClose={onCancel}>
    <View style={local.overlay}>
      <View accessibilityViewIsModal style={[styles.panel, local.dialog]}>
        <ScrollView bounces={false} contentContainerStyle={local.content}>
          <Text accessibilityRole="header" style={styles.section}>Translation practice</Text>
          <View style={styles.row}>
            <Text style={[styles.label, styles.rowText]}>Show target grammar</Text>
            <Switch accessibilityLabel="Show target grammar" value={showTarget} onValueChange={setShowTarget} />
          </View>
          <View style={styles.row}>
            <Text style={[styles.label, styles.rowText]}>Show translation hints</Text>
            <Switch accessibilityLabel="Show translation hints" value={showHint} onValueChange={setShowHint} />
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Number of questions</Text>
            <Text style={styles.label}>{count}</Text>
          </View>
          {maxQuestions > min && <QuestionCountSlider min={min} max={maxQuestions} value={count} onChange={setCount} />}
          <Action label="Start practice" onPress={() => onStart(count, { showTarget, showHint })} />
          <Action label="Cancel" secondary onPress={onCancel} />
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

function QuestionCountSlider({ min, max, value, onChange }: {
  min: number; max: number; value: number; onChange: (count: number) => void;
}) {
  const width = useRef(0);
  const initialX = useRef(0);
  const range = max - min;
  const [trackWidth, setTrackWidth] = useState(0);
  const thumbRadius = 10;
  const trackLength = Math.max(0, trackWidth - 2 * thumbRadius);
  const fraction = (value - min) / range;
  const pan = useMemo(() => {
    function setFromPosition(x: number) {
      if (width.current <= 2 * thumbRadius) return;
      const relative = (x - thumbRadius) / (width.current - 2 * thumbRadius);
      onChange(Math.min(max, Math.max(min, Math.round(min + relative * range))));
    }
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: event => {
        initialX.current = event.nativeEvent.locationX;
        setFromPosition(initialX.current);
      },
      onPanResponderMove: (_event, gesture) => setFromPosition(initialX.current + gesture.dx),
    });
  }, [max, min, onChange, range]);

  return <View>
    <View {...pan.panHandlers} accessible accessibilityRole="adjustable" accessibilityLabel="Number of questions"
      accessibilityValue={{ min, max, now: value }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event => {
        const next = value + (event.nativeEvent.actionName === 'increment' ? 1 : -1);
        onChange(Math.min(max, Math.max(min, next)));
      }}
      onLayout={event => {
        width.current = event.nativeEvent.layout.width;
        setTrackWidth(width.current);
      }} style={local.slider}>
      <View pointerEvents="none" style={local.track}>
        <View style={[local.fill, { width: trackLength * fraction }]} />
        <View style={[local.thumb, { left: trackLength * fraction - thumbRadius }]} />
      </View>
    </View>
    <View style={local.range}>
      <Text style={local.endpoint}>{min}</Text>
      <Text style={local.endpoint}>{max}</Text>
    </View>
  </View>;
}

const local = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(16, 24, 40, 0.46)' },
  dialog: { width: '100%', maxWidth: 420, maxHeight: '90%', alignSelf: 'center', padding: 0 },
  content: { padding: 20, gap: 8 },
  slider: { height: 44, justifyContent: 'center' },
  track: { height: 5, borderRadius: 8, marginHorizontal: 10, backgroundColor: colors.border },
  fill: { height: 5, borderRadius: 8, backgroundColor: colors.blue },
  thumb: { position: 'absolute', top: -7.5, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.blue },
  range: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  endpoint: { color: colors.muted, fontSize: 13 },
});
