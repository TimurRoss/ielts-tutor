import * as SecureStore from 'expo-secure-store';
import { defaultArenaModel, validArenaModel, type ArenaSettings } from './arena';

const storageKey = 'arena.settings';

export async function loadArenaSettings(): Promise<ArenaSettings> {
  const stored = await SecureStore.getItemAsync(storageKey);
  return stored ? JSON.parse(stored) : { key: '', model: defaultArenaModel };
}

export async function saveArenaSettings(settings: ArenaSettings) {
  if (!validArenaModel(settings.model)) throw new Error('Enter a valid Arena model ID.');
  await SecureStore.setItemAsync(storageKey, JSON.stringify(settings));
}
