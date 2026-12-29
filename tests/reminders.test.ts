import * as Notifications from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { getReminderSettings, parseReminderTime, restoreDailyReminder, saveReminderSettings } from '../src/reminders';

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getNotificationChannelAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  AndroidImportance: { DEFAULT: 3, NONE: 0 },
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
}));

const native = jest.mocked(Notifications);
const db = {
  execAsync: jest.fn(),
  runAsync: jest.fn(),
  getFirstAsync: jest.fn(),
} as unknown as SQLiteDatabase;
const granted = { granted: true, canAskAgain: true, expires: 'never', status: 'granted' } as Notifications.NotificationPermissionsStatus;
const denied = { ...granted, granted: false, status: 'denied' } as Notifications.NotificationPermissionsStatus;

beforeEach(() => {
  jest.clearAllMocks();
  native.getPermissionsAsync.mockResolvedValue(granted);
  native.getAllScheduledNotificationsAsync.mockResolvedValue([]);
  native.getNotificationChannelAsync.mockResolvedValue(null);
});

test('accepts local times at the boundaries of the day', () => {
  expect(parseReminderTime('00:00')).toEqual({ hour: 0, minute: 0 });
  expect(parseReminderTime('19:00')).toEqual({ hour: 19, minute: 0 });
  expect(parseReminderTime('23:59')).toEqual({ hour: 23, minute: 59 });
});

test.each(['24:00', '12:60', '9:00', '19:0', '', 'ab:cd', ' 19:00', '19:00\n'])('rejects invalid time %j', value => {
  expect(parseReminderTime(value)).toBeNull();
});

test('updates a fixed daily notification and cancels that same notification when disabled', async () => {
  await saveReminderSettings(db, '19:00', true);
  await saveReminderSettings(db, '21:05', true);
  expect(native.scheduleNotificationAsync).toHaveBeenLastCalledWith(expect.objectContaining({
    identifier: 'daily-study-reminder', trigger: { type: 'daily', hour: 21, minute: 5, channelId: 'study-reminders' },
  }));
  expect(native.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  await saveReminderSettings(db, '21:05', false);
  expect(native.cancelScheduledNotificationAsync).toHaveBeenCalledWith('daily-study-reminder');
});

test('does not schedule a reminder after Android denies permission', async () => {
  native.getPermissionsAsync.mockResolvedValue(denied);
  native.requestPermissionsAsync.mockResolvedValue(denied);
  await expect(saveReminderSettings(db, '19:00', true)).rejects.toThrow('permission was denied');
  expect(native.scheduleNotificationAsync).not.toHaveBeenCalled();
});

test('uses and restores the time of an existing native reminder', async () => {
  native.getAllScheduledNotificationsAsync.mockResolvedValue([{
    identifier: 'daily-study-reminder', trigger: { type: 'daily', hour: 8, minute: 30 },
  } as Notifications.NotificationRequest]);
  await expect(getReminderSettings(db)).resolves.toMatchObject({ enabled: true, time: '08:30' });
  await restoreDailyReminder();
  expect(native.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({
    identifier: 'daily-study-reminder', trigger: { type: 'daily', hour: 8, minute: 30, channelId: 'study-reminders' },
  }));
});
