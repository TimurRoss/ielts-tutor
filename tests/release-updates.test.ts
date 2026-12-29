import { checkLatestRelease, compareVersions, isReleaseApkUrl, isReleaseRepository, parseVersion, selectRelease } from '../src/updates/releases';
import { createElement } from 'react';
import { AppState, Alert, Linking, type AppStateStatus } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { ReleaseUpdatePanel, ReleaseUpdatePrompt, ReleaseUpdateProvider } from '../src/updates';

const repository = { owner: 'example', name: 'tutor-app' };
const apkUrl = 'https://github.com/example/tutor-app/releases/download/v1.10.0/tutor.apk';
const release = {
  tag_name: 'v1.10.0', draft: false, prerelease: false,
  assets: [{ name: 'tutor.apk', browser_download_url: apkUrl }],
};

test('compares semantic versions including prereleases and build metadata', () => {
  expect(compareVersions('v1.10.0', '1.9.9')).toBe(1);
  expect(compareVersions('1.0.0', '1.0.0-rc.1')).toBe(1);
  expect(compareVersions('1.0.0-rc.10', '1.0.0-rc.2')).toBe(1);
  expect(compareVersions('1.0.0-alpha.1', '1.0.0-alpha.beta')).toBe(-1);
  expect(compareVersions('1.0.0+build.2', '1.0.0')).toBe(0);
  expect(parseVersion('1.01.0')).toBeNull();
  expect(parseVersion('1.0.0-01')).toBeNull();
  expect(compareVersions('unknown', '1.0.0')).toBeNull();
});

test('only selects a newer stable release with a matching GitHub APK', () => {
  expect(selectRelease(release, repository, '1.9.0')).toEqual({ version: '1.10.0', apkUrl });
  expect(selectRelease(release, repository, '1.10.0')).toBeNull();
  expect(selectRelease({ ...release, draft: true }, repository, '1.0.0')).toBeNull();
  expect(selectRelease({ ...release, prerelease: true }, repository, '1.0.0')).toBeNull();
  expect(selectRelease({ ...release, tag_name: 'v2.0.0-beta' }, repository, '1.0.0')).toBeNull();
  expect(selectRelease({ ...release, assets: [] }, repository, '1.0.0')).toBeNull();
  expect(selectRelease({ ...release, assets: [{ name: 'other.apk', browser_download_url: apkUrl }] }, repository, '1.0.0')).toBeNull();
  expect(selectRelease(null, repository, '1.0.0')).toBeNull();
});

test('rejects unsafe or mismatched download URLs', () => {
  expect(isReleaseApkUrl(apkUrl, repository, 'v1.10.0')).toBe(true);
  for (const url of [
    apkUrl.replace('https:', 'http:'),
    apkUrl.replace('github.com', 'github.com.evil.test'),
    apkUrl.replace('example/', 'other/'),
    apkUrl.replace('v1.10.0/', 'v1.11.0/'),
    `${apkUrl}?redirect=evil`,
    apkUrl.replace('tutor.apk', 'file%2Fother.apk'),
    apkUrl.replace('tutor.apk', 'file.zip'),
    apkUrl.replace('github.com', 'evil@github.com'),
  ]) expect(isReleaseApkUrl(url, repository, 'v1.10.0')).toBe(false);
  expect(isReleaseRepository({ owner: '../example', name: 'tutor-app' })).toBe(false);
  expect(isReleaseRepository({ owner: 'example', name: '../tutor-app' })).toBe(false);
});

test('checks the public latest endpoint and handles missing releases and failures', async () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  try {
    fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => release } as Response);
    await expect(checkLatestRelease(repository, '1.0.0')).resolves.toEqual({ version: '1.10.0', apkUrl });
    expect(fetchMock).toHaveBeenCalledWith('https://api.github.com/repos/example/tutor-app/releases/latest', expect.objectContaining({ signal: expect.any(Object) }));
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 } as Response);
    await expect(checkLatestRelease(repository, '1.0.0')).resolves.toBeNull();
    fetchMock.mockResolvedValueOnce({ ok: false, status: 403 } as Response);
    await expect(checkLatestRelease(repository, '1.0.0')).rejects.toThrow();
    fetchMock.mockRejectedValueOnce(new Error('Offline'));
    await expect(checkLatestRelease(repository, '1.0.0')).rejects.toThrow('Offline');
  } finally {
    fetchMock.mockRestore();
  }
});

test('bounds an unresponsive request', async () => {
  jest.useFakeTimers();
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise(() => {}));
  try {
    const result = checkLatestRelease(repository, '1.0.0');
    const assertion = expect(result).rejects.toThrow('timed out');
    jest.advanceTimersByTime(12000);
    await assertion;
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
  } finally {
    fetchMock.mockRestore();
    jest.useRealTimers();
  }
});

test('checks on mount and return from background, then lets Settings retry and download', async () => {
  const initialState = AppState.currentState;
  AppState.currentState = 'active';
  const listeners = new Set<(state: AppStateStatus) => void>();
  const appState = jest.spyOn(AppState, 'addEventListener').mockImplementation(((event: string, listener: (state: AppStateStatus) => void) => {
    if (event === 'change') listeners.add(listener);
    return { remove: () => listeners.delete(listener) };
  }) as typeof AppState.addEventListener);
  const fetchMock = jest.spyOn(globalThis, 'fetch')
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue({ ok: true, status: 200, json: async () => release } as Response);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  try {
    const screen = await render(createElement(ReleaseUpdateProvider, { repository, installedVersion: '1.0.0' },
      createElement(ReleaseUpdatePanel), createElement(ReleaseUpdatePrompt)));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Unable to check for updates/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Check for updates' }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Version 1.10.0 is available.')).toBeTruthy();
    expect(alert).toHaveBeenCalledWith('Update available', expect.any(String), expect.any(Array));
    await fireEvent.press(screen.getByRole('button', { name: 'Download 1.10.0' }));
    const buttons = alert.mock.calls[alert.mock.calls.length - 1][2];
    buttons?.find((button) => button.text === 'Open browser')?.onPress?.();
    expect(open).toHaveBeenCalledWith(apkUrl);
    await act(async () => { listeners.forEach((listener) => listener('inactive')); listeners.forEach((listener) => listener('active')); });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => { listeners.forEach((listener) => listener('background')); });
    await act(async () => { listeners.forEach((listener) => listener('active')); });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(alert.mock.calls.filter(([title]) => title === 'Update available')).toHaveLength(1);
    await screen.unmount();
  } finally {
    AppState.currentState = initialState;
    appState.mockRestore();
    fetchMock.mockRestore();
    alert.mockRestore();
    open.mockRestore();
  }
});

test('waits until the app is active before prompting and opens the download directly', async () => {
  const initialState = AppState.currentState;
  AppState.currentState = 'active';
  const listeners = new Set<(state: AppStateStatus) => void>();
  const appState = jest.spyOn(AppState, 'addEventListener').mockImplementation(((event: string, listener: (state: AppStateStatus) => void) => {
    if (event === 'change') listeners.add(listener);
    return { remove: () => listeners.delete(listener) };
  }) as typeof AppState.addEventListener);
  let completeRequest: (response: Response) => void = () => {};
  const fetchMock = jest.spyOn(globalThis, 'fetch')
    .mockImplementationOnce(() => new Promise((resolve) => { completeRequest = resolve; }))
    .mockResolvedValue({ ok: false, status: 404 } as Response);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  try {
    const screen = await render(createElement(ReleaseUpdateProvider, { repository, installedVersion: '1.0.0' }, createElement(ReleaseUpdatePrompt)));
    await act(async () => { listeners.forEach((listener) => listener('background')); });
    await act(async () => {
      completeRequest({ ok: true, status: 200, json: async () => ({
        ...release, tag_name: 'v2.0.0', assets: [{ name: 'tutor.apk', browser_download_url: apkUrl.replace('v1.10.0', 'v2.0.0') }],
      }) } as Response);
    });
    expect(alert).not.toHaveBeenCalled();
    await act(async () => { listeners.forEach((listener) => listener('active')); });
    expect(alert).toHaveBeenCalledTimes(1);
    const buttons = alert.mock.calls[0][2];
    buttons?.find((button) => button.text === 'Download')?.onPress?.();
    expect(open).toHaveBeenCalledWith(apkUrl.replace('v1.10.0', 'v2.0.0'));
    await screen.unmount();
  } finally {
    AppState.currentState = initialState;
    appState.mockRestore();
    fetchMock.mockRestore();
    alert.mockRestore();
    open.mockRestore();
  }
});
