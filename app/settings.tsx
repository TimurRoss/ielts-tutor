import { useRouter } from 'expo-router';
import { ArenaSettingsPanel } from '../src/arena-settings';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, Linking, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { getReminderSettings, parseReminderTime, saveReminderSettings } from '../src/reminders';
import { GrammarPassMarkSettings } from '../src/grammar-pass-mark-settings';
import { StreakTargetSettings } from '../src/streak-target-settings';
import { Action, colors, styles } from '../src/ui';
import { ReleaseUpdatePanel } from '../src/updates';

export default function Settings() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [time, setTime] = useState('19:00');
  const [savedTime, setSavedTime] = useState('19:00');
  const [enabled, setEnabled] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [busy, setBusy] = useState(true);
  const [feedback, setFeedback] = useState('');
  const saving = useRef(false);

  const refresh = useCallback(async () => {
    const settings = await getReminderSettings(db);
    setTime(settings.time);
    setSavedTime(settings.time);
    setEnabled(settings.enabled);
    setPermissionDenied(settings.permissionDenied);
  }, [db]);

  useEffect(() => {
    let active = true;
    void refresh().catch(() => {
      if (active) setFeedback('Unable to load reminder settings.');
    }).finally(() => {
      if (active) setBusy(false);
    });
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && !saving.current) {
        void refresh().catch(() => setFeedback('Unable to refresh reminder settings.'));
      }
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [refresh]);

  async function save(nextEnabled: boolean, nextTime: string) {
    if (saving.current) return;
    if (!parseReminderTime(nextTime)) {
      setFeedback('Enter a valid time in HH:MM format, such as 19:00.');
      return;
    }
    saving.current = true;
    Keyboard.dismiss();
    setBusy(true);
    setFeedback('');
    try {
      await saveReminderSettings(db, nextTime, nextEnabled);
      await refresh();
      setFeedback(nextEnabled ? 'Daily reminder saved.' : 'Daily reminder is off.');
    } catch (error) {
      await refresh().catch(() => undefined);
      setFeedback(error instanceof Error ? error.message : 'Unable to save reminder settings.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <ScrollView keyboardShouldPersistTaps="handled" style={styles.screen} contentContainerStyle={styles.content}>
    <View style={styles.panel}>
      <Text style={styles.section}>Study reminders</Text>
      <View style={styles.row}>
        <View style={styles.rowText}>
          <Text style={styles.label}>Daily reminder</Text>
          <Text style={styles.body}>Receive a local reminder to study IELTS.</Text>
        </View>
        <Switch accessibilityLabel="Daily reminder" value={enabled} disabled={busy}
          onValueChange={value => { void save(value, value ? time : savedTime); }} />
      </View>
      <Text style={styles.label}>Reminder time</Text>
      <TextInput accessibilityLabel="Reminder time in 24-hour format" style={styles.input}
        value={time} onChangeText={setTime} placeholder="19:00"
        maxLength={5} editable={!busy} />
      <Text style={styles.body}>Use local time in HH:MM format.</Text>
      <Action label="Save time" secondary disabled={busy || time === savedTime}
        onPress={() => { void save(enabled, time); }} />
      {!!feedback && <Text style={[styles.body, { color: colors.muted }]} accessibilityLiveRegion="polite">{feedback}</Text>}
      {permissionDenied && <>
        <Text style={styles.body}>Notifications are blocked in Android settings.</Text>
        <Action label="Open notification settings" secondary onPress={() => {
          void Linking.openSettings().catch(() => setFeedback('Unable to open Android settings.'));
        }} />
      </>}
    </View>
    <ReleaseUpdatePanel />
    <StreakTargetSettings />
    <GrammarPassMarkSettings />
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.section}>Mistakes history</Text>
      <Action label="Review past mistakes" secondary onPress={() => router.push('/mistakes-history')} />
    </View>
    <ArenaSettingsPanel />
  </ScrollView>;
}
