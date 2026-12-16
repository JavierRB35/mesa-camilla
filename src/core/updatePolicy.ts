/** Reglas puras del canal de actualizaciones (con tests). Igual que en Enigma. */

export const CHANNEL = 'JavierRB35/mesa-camilla-updates';
export const PACKAGE = 'app.mesacamilla.tv';
export const LATEST_URL = `https://raw.githubusercontent.com/${CHANNEL}/main/latest.json`;
const APK_PREFIX = `https://github.com/${CHANNEL}/releases/download/`;

export interface Latest {
  versionName: string;
  versionCode: number;
  apkUrl: string;
  apkSha256: string;
  apkSize: number;
  notes: string;
}

/** Valida el `latest.json` del canal. Cualquier cosa rara → null (no se ofrece nada). */
export function parseLatest(raw: unknown, packageName = PACKAGE): Latest | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.packageName !== undefined && r.packageName !== packageName) return null;
  const { versionName, versionCode, apkUrl, apkSha256, apkSize, notes } = r;
  if (typeof versionName !== 'string' || !/^\d+\.\d+\.\d+$/.test(versionName)) return null;
  if (typeof versionCode !== 'number' || !Number.isInteger(versionCode) || versionCode <= 0) return null;
  if (typeof apkUrl !== 'string' || !apkUrl.startsWith(APK_PREFIX) || !apkUrl.endsWith('.apk')) return null;
  if (typeof apkSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(apkSha256)) return null;
  if (typeof apkSize !== 'number' || apkSize <= 0 || apkSize > 300e6) return null;
  return { versionName, versionCode, apkUrl, apkSha256, apkSize, notes: typeof notes === 'string' ? notes.slice(0, 600) : '' };
}

export function isNewer(latest: Latest | null, installedCode: number): latest is Latest {
  return !!latest && latest.versionCode > installedCode;
}

/** Comprobación automática como mucho una vez al día. */
export function checkDue(lastCheck: number, now: number, intervalMs = 24 * 3600e3): boolean {
  return lastCheck <= 0 || now < lastCheck || now - lastCheck >= intervalMs;
}

/** 1.2.3 → 10203 (misma fórmula que build.gradle y vite.config.ts). */
export function versionCodeOf(name: string): number {
  const [a, b, c] = name.split('.').map(Number);
  return a * 10000 + b * 100 + c;
}
