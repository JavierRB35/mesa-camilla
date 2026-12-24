/**
 * Actualizaciones por GitHub Releases, igual que en Enigma: lee `latest.json` del canal público
 * (como mucho una vez al día) y, si hay versión nueva, enciende un punto discreto en «Ajustes».
 * Nunca interrumpe una partida. Desde Ajustes, el plugin nativo ApkUpdater descarga la APK,
 * comprueba su SHA-256 y abre el instalador de Android.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { SaveStore } from './save';
import { checkDue, isNewer, LATEST_URL, PACKAGE, parseLatest, type Latest } from './updatePolicy';

export const INSTALLED_VERSION = __APP_VERSION__;
export const INSTALLED_CODE = __APP_VERSION_CODE__;

interface ApkUpdaterPlugin {
  downloadAndInstall(o: { url: string; sha256: string; size: number }): Promise<{ status: string }>;
  canInstall(): Promise<{ ok: boolean }>;
  addListener(ev: 'progress', fn: (e: { done: number; total: number }) => void): Promise<PluginListenerHandle>;
}
const ApkUpdater = registerPlugin<ApkUpdaterPlugin>('ApkUpdater');

export function availableUpdate(save: SaveStore): Latest | null {
  const l = save.data.update.latest;
  return isNewer(l, INSTALLED_CODE) ? l : null;
}

export async function checkForUpdate(save: SaveStore, force = false): Promise<{ ok: boolean; latest: Latest | null }> {
  const now = Date.now();
  if (!force && !checkDue(save.data.update.lastCheck, now)) return { ok: true, latest: availableUpdate(save) };
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 12000);
    const res = await fetch(`${LATEST_URL}?t=${now}`, { cache: 'no-store', signal: ctl.signal });
    clearTimeout(t);
    if (!res.ok) throw new Error(String(res.status));
    const latest = parseLatest(await res.json(), PACKAGE);
    save.update((d) => {
      d.update.lastCheck = now;
      d.update.latest = latest;
    });
    return { ok: true, latest: availableUpdate(save) };
  } catch {
    return { ok: false, latest: availableUpdate(save) };
  }
}

/** ¿Android ya deja instalar desde la app? (Fuera de Android, siempre sí.) */
export async function canInstallUpdates(): Promise<boolean> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('ApkUpdater')) return true;
  try {
    return (await ApkUpdater.canInstall()).ok;
  } catch {
    return false;
  }
}

/** Descarga e instala. `onProgress` recibe 0–1. */
export async function installUpdate(l: Latest, onProgress: (p: number) => void): Promise<'installing' | 'browser' | 'permission' | 'error'> {
  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('ApkUpdater')) {
    const h = await ApkUpdater.addListener('progress', (e) => onProgress(e.total > 0 ? e.done / e.total : 0));
    try {
      await ApkUpdater.downloadAndInstall({ url: l.apkUrl, sha256: l.apkSha256, size: l.apkSize });
      return 'installing';
    } catch (e) {
      return String((e as Error)?.message ?? '').includes('permitir') ? 'permission' : 'error';
    } finally {
      void h.remove();
    }
  }
  window.open(l.apkUrl, '_blank');
  return 'browser';
}
