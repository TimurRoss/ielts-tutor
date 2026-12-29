import * as Notifications from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

const reminderId = 'daily-study-reminder';
const channelId = 'study-reminders';
const defaultTime = '19:00';
let reminderChanges = Promise.resolve();

function changeReminder(operation: () => Promise<void>) {
  const result = reminderChanges.then(operation);
  reminderChanges = result.catch(() => undefined);
  return result;
}


Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export function parseReminderTime(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match || value.length !== 5) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? { hour, minute } : null;
}

async function preparePreferences(db: SQLiteDatabase) {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS reminder_preferences (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      time TEXT NOT NULL
    );
  `);
}

async function getScheduledReminder() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.find(notification => notification.identifier === reminderId);
}

function getDailyTrigger(reminder?: Notifications.NotificationRequest) {
  const trigger = reminder?.trigger;
  return trigger && 'type' in trigger && trigger.type === 'daily' ? trigger : null;
}

async function scheduleReminder(hour: number, minute: number) {
  await Notifications.scheduleNotificationAsync({
    identifier: reminderId,
    content: {
      title: 'Time to study IELTS',
      body: 'Review your flashcards and complete a grammar session.',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId,
    },
  });
}

export function restoreDailyReminder() {
  return changeReminder(async () => {
    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) return;
    // Android removes pending alarms after a force-stop. Restore the saved alarm on launch.
    const trigger = getDailyTrigger(await getScheduledReminder());
    if (trigger) await scheduleReminder(trigger.hour, trigger.minute);
  });
}

export async function getReminderSettings(db: SQLiteDatabase) {
  await preparePreferences(db);
  const [preference, reminder, permission, channel] = await Promise.all([
    db.getFirstAsync<{ time: string }>('SELECT time FROM reminder_preferences WHERE id = 1'),
    getScheduledReminder(),
    Notifications.getPermissionsAsync(),
    Platform.OS === 'android' ? Notifications.getNotificationChannelAsync(channelId) : null,
  ]);
  const trigger = getDailyTrigger(reminder);
  const time = trigger
    ? `${String(trigger.hour).padStart(2, '0')}:${String(trigger.minute).padStart(2, '0')}`
    : preference && parseReminderTime(preference.time) ? preference.time : defaultTime;
  return {
    time,
    enabled: Boolean(reminder),
    permissionDenied: (!permission.granted && (!permission.canAskAgain || Boolean(reminder))) ||
      channel?.importance === Notifications.AndroidImportance.NONE,
  };
}

export function saveReminderSettings(db: SQLiteDatabase, time: string, enabled: boolean) {
  return changeReminder(async () => {
    const parsed = parseReminderTime(time);
    if (!parsed) throw new Error('Enter a valid time in HH:MM format.');
    await preparePreferences(db);
    if (enabled) {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(channelId, {
          name: 'Study reminders',
          importance: Notifications.AndroidImportance.DEFAULT,
        });
      }
      let permission = await Notifications.getPermissionsAsync();
      if (!permission.granted && permission.canAskAgain) {
        permission = await Notifications.requestPermissionsAsync();
      }
      if (!permission.granted) {
        throw new Error('Notification permission was denied. Allow notifications to enable reminders.');
      }
      await scheduleReminder(parsed.hour, parsed.minute);
    } else {
      await Notifications.cancelScheduledNotificationAsync(reminderId);
    }
    await db.runAsync(`
      INSERT INTO reminder_preferences (id, time) VALUES (1, ?)
      ON CONFLICT(id) DO UPDATE SET time = excluded.time
    `, time);
  });
}
