import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, Alert, Linking, Text, View } from 'react-native';
import { Action, styles } from '../ui';
import {
  checkLatestRelease, isReleaseRepository, parseVersion,
  type AvailableRelease, type ReleaseRepository,
} from './releases';

type CheckStatus = 'idle' | 'checking' | 'current' | 'available' | 'error' | 'unavailable';

type UpdateContextValue = {
  installedVersion: string;
  status: CheckStatus;
  release: AvailableRelease | null;
  check: () => Promise<void>;
  download: () => void;
  openDownload: () => void;
};

const UpdateContext = createContext<UpdateContextValue | null>(null);
const promptedVersions = new Set<string>();

export function ReleaseUpdateProvider({ children, repository, installedVersion }: PropsWithChildren<{
  repository?: ReleaseRepository;
  installedVersion: string;
}>) {
  const owner = repository?.owner;
  const name = repository?.name;
  const [status, setStatus] = useState<CheckStatus>('idle');
  const [release, setRelease] = useState<AvailableRelease | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const generation = useRef(0);

  const check = useCallback((): Promise<void> => {
    const target = owner && name ? { owner, name } : undefined;
    if (!isReleaseRepository(target) || !parseVersion(installedVersion)) {
      setStatus('unavailable');
      return Promise.resolve();
    }
    if (inFlight.current) return inFlight.current;
    setStatus('checking');
    const requestGeneration = generation.current;
    const request = checkLatestRelease(target, installedVersion).then((latest) => {
      if (generation.current !== requestGeneration) return;
      setRelease(latest);
      setStatus(latest ? 'available' : 'current');
    }).catch(() => {
      if (generation.current === requestGeneration) setStatus('error');
    }).finally(() => {
      if (inFlight.current === request) inFlight.current = null;
    });
    inFlight.current = request;
    return request;
  }, [owner, name, installedVersion]);

  useEffect(() => {
    generation.current += 1;
    setRelease(null);
    setStatus('idle');
    void check();
    let wasInBackground = AppState.currentState === 'background';
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') wasInBackground = true;
      if (state === 'active' && wasInBackground) {
        wasInBackground = false;
        void check();
      }
    });
    return () => {
      generation.current += 1;
      inFlight.current = null;
      subscription.remove();
    };
  }, [check]);

  const openDownload = useCallback(() => {
    if (!release) return;
    void Linking.openURL(release.apkUrl).catch(() => {
      Alert.alert('Unable to open browser', 'Check that a browser is available and try again.');
    });
  }, [release]);

  const download = useCallback(() => {
    if (!release) return;
    Alert.alert('Download update?', `Version ${release.version} will open in your browser. After downloading, Android will ask you to confirm installation.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Open browser', onPress: openDownload },
    ]);
  }, [release, openDownload]);

  return <UpdateContext.Provider value={{ installedVersion, status, release, check, download, openDownload }}>
    {children}
  </UpdateContext.Provider>;
}

export function useReleaseUpdates() {
  const context = useContext(UpdateContext);
  if (!context) throw new Error('Release updates require ReleaseUpdateProvider.');
  return context;
}

export function ReleaseUpdatePrompt() {
  const { release, openDownload } = useReleaseUpdates();
  const [isActive, setIsActive] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setIsActive(state === 'active'));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (!isActive || !release || promptedVersions.has(release.version)) return;
    promptedVersions.add(release.version);
    Alert.alert('Update available', `Version ${release.version} is ready to download. Android will ask you to confirm installation after downloading.`, [
      { text: 'Later', style: 'cancel' },
      { text: 'Download', onPress: openDownload },
    ]);
  }, [isActive, release, openDownload]);
  return null;
}

export function ReleaseUpdatePanel() {
  const { installedVersion, status, release, check, download } = useReleaseUpdates();
  const feedback: Record<CheckStatus, string> = {
    idle: 'Check for a new Android release.',
    checking: 'Checking for updates…',
    current: 'No newer public APK release was found.',
    available: `Version ${release?.version ?? ''} is available.`,
    error: 'Unable to check for updates. Check your connection and try again.',
    unavailable: 'Update checks are unavailable in this build.',
  };
  return <View style={styles.panel}>
    <Text style={styles.section}>App updates</Text>
    <Text style={styles.body}>Installed version {installedVersion}</Text>
    <Text style={styles.body} accessibilityLiveRegion="polite">{feedback[status]}</Text>
    <Action label={status === 'checking' ? 'Checking…' : 'Check for updates'}
      secondary disabled={status === 'checking' || status === 'unavailable'} onPress={() => { void check(); }} />
    {release && <Action label={`Download ${release.version}`} onPress={download} />}
  </View>;
}
