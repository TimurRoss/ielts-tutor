import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

export const colors = {
  background: '#F4F5F7',
  surface: '#FFFFFF',
  text: '#101828',
  muted: '#475569',
  border: '#DDE4EE',
  blue: '#2563EB',
  blueText: '#1D4ED8',
  blueLight: '#E9F0FF',
  error: '#9F2421',
  errorLight: '#FDE8E7',
  warning: '#784B05',
  warningLight: '#FFF2CF',
};

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 36, gap: 16 },
  panel: { backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10 },
  title: { color: colors.text, fontSize: 32, fontWeight: '700', letterSpacing: -1 },
  section: { color: colors.text, fontSize: 18, fontWeight: '700' },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  body: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  error: { color: colors.error, fontSize: 15, lineHeight: 21 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 52 },
  rowText: { flex: 1, gap: 3 },
  input: { borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: 12, color: colors.text, fontSize: 16, minHeight: 48, backgroundColor: colors.surface },
});

export function Action({ label, onPress, disabled = false, secondary = false }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return <Pressable
    accessibilityRole="button"
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => [
      {
        minHeight: 48, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10,
        justifyContent: 'center', alignItems: 'center',
        backgroundColor: secondary ? colors.blueLight : colors.blue,
      },
      (disabled || pressed) && { opacity: disabled ? 0.48 : 0.76 },
    ]}
  >
    <Text style={[styles.label, { color: secondary ? colors.blueText : colors.surface }]}>{label}</Text>
  </Pressable>;
}

export function Message({ children, error = false }: PropsWithChildren<{ error?: boolean }>) {
  return <View style={styles.panel} accessibilityLiveRegion={error ? 'polite' : 'none'}>
    <Text style={error ? styles.error : styles.body}>{children}</Text>
  </View>;
}

export function Loading() {
  return <ActivityIndicator color={colors.blue} accessibilityLabel="Loading" />;
}

export function cardCount(count: number) {
  return `${count} ${count === 1 ? 'card' : 'cards'}`;
}
