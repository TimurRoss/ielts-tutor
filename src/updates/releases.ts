export type ReleaseRepository = { owner: string; name: string };

export type AvailableRelease = { version: string; apkUrl: string };

type Version = { major: number; minor: number; patch: number; prerelease: string[] };

export function parseVersion(value: string): Version | null {
  const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.exec(value);
  if (!match) return null;
  const [major, minor, patch] = match.slice(1, 4).map(Number);
  const prerelease = match[4]?.split('.') ?? [];
  if (![major, minor, patch].every(Number.isSafeInteger) ||
      prerelease.some((part) => /^\d+$/.test(part) && part.length > 1 && part.startsWith('0'))) return null;
  return { major, minor, patch, prerelease };
}

export function compareVersions(left: string, right: string): number | null {
  const first = parseVersion(left);
  const second = parseVersion(right);
  if (!first || !second) return null;
  for (const key of ['major', 'minor', 'patch'] as const) {
    if (first[key] !== second[key]) return first[key] > second[key] ? 1 : -1;
  }
  if (!first.prerelease.length && !second.prerelease.length) return 0;
  if (!first.prerelease.length) return 1;
  if (!second.prerelease.length) return -1;
  for (let index = 0; index < Math.max(first.prerelease.length, second.prerelease.length); index++) {
    const a = first.prerelease[index];
    const b = second.prerelease[index];
    if (a === b) continue;
    if (a === undefined) return -1;
    if (b === undefined) return 1;
    const numericA = /^\d+$/.test(a);
    const numericB = /^\d+$/.test(b);
    if (numericA && numericB) return a.length !== b.length ? (a.length > b.length ? 1 : -1) : (a > b ? 1 : -1);
    if (numericA !== numericB) return numericA ? -1 : 1;
    return a > b ? 1 : -1;
  }
  return 0;
}

export function isReleaseRepository(repository: ReleaseRepository | undefined): repository is ReleaseRepository {
  return !!repository && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/.test(repository.owner) &&
    repository.owner.length <= 39 && /^[a-zA-Z0-9_.-]+$/.test(repository.name) &&
    repository.name.length <= 100 && repository.name !== '.' && repository.name !== '..';
}

export function isReleaseApkUrl(url: string, repository: ReleaseRepository, tag: string): boolean {
  if (!isReleaseRepository(repository)) return false;
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split('/').slice(1).map(decodeURIComponent);
    return parsed.protocol === 'https:' && parsed.hostname === 'github.com' && !parsed.port &&
      !parsed.username && !parsed.password && !parsed.search && !parsed.hash && parts.length === 6 &&
      parts[0].toLowerCase() === repository.owner.toLowerCase() &&
      parts[1].toLowerCase() === repository.name.toLowerCase() && parts[2] === 'releases' &&
      parts[3] === 'download' && parts[4] === tag && !/[\\/]/.test(parts[4]) &&
      !/[\\/]/.test(parts[5]) && /^[^\x00-\x1f]+\.apk$/i.test(parts[5]);
  } catch {
    return false;
  }
}

export function selectRelease(data: unknown, repository: ReleaseRepository, installedVersion: string): AvailableRelease | null {
  if (!data || typeof data !== 'object') return null;
  const release = data as Record<string, unknown>;
  if (release.draft !== false || release.prerelease !== false || typeof release.tag_name !== 'string' || !Array.isArray(release.assets)) return null;
  const version = parseVersion(release.tag_name);
  if (!version || version.prerelease.length || compareVersions(release.tag_name, installedVersion) !== 1) return null;
  for (const item of release.assets) {
    if (!item || typeof item !== 'object') continue;
    const asset = item as Record<string, unknown>;
    if (typeof asset.name === 'string' && /\.apk$/i.test(asset.name) && typeof asset.browser_download_url === 'string' &&
        isReleaseApkUrl(asset.browser_download_url, repository, release.tag_name)) {
      const filename = decodeURIComponent(new URL(asset.browser_download_url).pathname.split('/').pop()!);
      if (filename === asset.name) return { version: release.tag_name.replace(/^v/, ''), apkUrl: asset.browser_download_url };
    }
  }
  return null;
}

export async function checkLatestRelease(repository: ReleaseRepository, installedVersion: string): Promise<AvailableRelease | null> {
  if (!isReleaseRepository(repository) || !parseVersion(installedVersion)) throw new Error('Invalid update configuration.');
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => {
        reject(new Error('Update check timed out.'));
        controller.abort();
      }, 12000);
    });
    const request = async () => {
      const response = await fetch(`https://api.github.com/repos/${repository.owner}/${repository.name}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' }, signal: controller.signal,
      });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error('Update check failed.');
      return selectRelease(await response.json(), repository, installedVersion);
    };
    return await Promise.race([request(), deadline]);
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}
