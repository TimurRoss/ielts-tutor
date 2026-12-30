import { useEffect, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { defaultArenaModel, listArenaModels } from './arena';
import { loadArenaSettings, saveArenaSettings } from './arena-settings-store';
import { Action, Message, styles } from './ui';
import { useArenaRequest } from './use-arena-request';

export function ArenaSettingsPanel() {
  const [key, setKey] = useState('');
  const [model, setModel] = useState(defaultArenaModel);
  const [busy, setBusy] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const saving = useRef(false);
  const catalog = useArenaRequest<{ key: string; models: string[] }>();

  useEffect(() => {
    let active = true;
    void loadArenaSettings().then(settings => {
      if (!active) return;
      setKey(settings.key);
      setModel(settings.model);
    }, () => {
      if (!active) return;
      setLoadFailed(true);
      setError('Could not read Arena settings. Reopen Settings to try again.');
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  async function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const selectedModel = model.trim() || defaultArenaModel;
      await saveArenaSettings({ key: key.trim(), model: selectedModel });
      setModel(selectedModel);
      setSaved(true);
    } catch (failure) {
      setError(failure instanceof Error && failure.message === 'Enter a valid Arena model ID.'
        ? failure.message : 'Could not save Arena settings.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const models = catalog.result?.key === key.trim() ? catalog.result.models : null;
  const matching = models?.filter(id => id.toLowerCase().includes(filter.trim().toLowerCase()));
  return <View style={styles.panel}>
    <Text style={styles.section}>Arena AI</Text>
    <Text style={styles.body}>Ask AI and translation checks send your answer to Arena using your key.</Text>
    <Text style={styles.label}>Arena API key</Text>
    <TextInput accessibilityLabel="Arena API key" style={styles.input} secureTextEntry autoCapitalize="none"
      autoCorrect={false} value={key} editable={!busy && !loadFailed && !catalog.busy} maxLength={512}
      onChangeText={value => { setKey(value); setSaved(false); }} />
    <Text style={styles.label}>Model ID</Text>
    <TextInput accessibilityLabel="Arena model ID" style={styles.input} autoCapitalize="none" autoCorrect={false}
      value={model} editable={!busy && !loadFailed} maxLength={160}
      onChangeText={value => { setModel(value); setSaved(false); }} />
    <Action label={catalog.busy ? 'Loading models…' : 'Load Arena models'} secondary
      disabled={busy || !key.trim() || catalog.busy || loadFailed}
      onPress={() => void catalog.run(async signal => ({ key: key.trim(), models: await listArenaModels(key.trim(), signal) }))} />
    {catalog.error && <Message error>{catalog.error}</Message>}
    {matching && <>
      <TextInput accessibilityLabel="Filter Arena models" placeholder="Filter models" style={styles.input}
        value={filter} onChangeText={setFilter} autoCapitalize="none" autoCorrect={false} />
      {matching.length === 0 && <Text style={styles.body}>No matching models.</Text>}
      {matching.slice(0, 8).map(id => <Action key={id} label={id} secondary disabled={busy}
        onPress={() => { setModel(id); setSaved(false); }} />)}
      {matching.length > 8 && <Text style={styles.body}>Filter the list to see more models.</Text>}
    </>}
    <Action label="Save Arena settings" disabled={busy || catalog.busy || loadFailed} onPress={() => void save()} />
    {saved && <Message>Arena settings saved.</Message>}
    {error && <Message error>{error}</Message>}
  </View>;
}
