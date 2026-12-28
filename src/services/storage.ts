import type { ActiveSession, MatchHistoryEntry } from '../types/game';

export const STORAGE_KEYS = {
  clientToken: 'mm3d_v1_client_token',
  playerName: 'mm3d_v1_player_name',
  history: 'mm3d_v1_history',
  demoDb: 'mm3d_v1_demo_db',
  activeSession: 'mm3d_v1_active_session',
  audioPrefs: 'mm3d_v1_audio_prefs',
} as const;

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getClientToken(): string {
  if (!hasLocalStorage()) return createUuid();
  const existing = window.localStorage.getItem(STORAGE_KEYS.clientToken);
  if (existing && existing.length >= 8) return existing;
  const fresh = createUuid();
  window.localStorage.setItem(STORAGE_KEYS.clientToken, fresh);
  return fresh;
}

export function getSavedPlayerName(): string {
  if (!hasLocalStorage()) return '';
  return window.localStorage.getItem(STORAGE_KEYS.playerName) ?? '';
}

export function savePlayerName(name: string): void {
  if (!hasLocalStorage()) return;
  window.localStorage.setItem(STORAGE_KEYS.playerName, name.trim());
}

export function getActiveSession(): ActiveSession | null {
  if (!hasLocalStorage()) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.activeSession);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveSession>;
    if (!parsed.gameId || !parsed.roomCode) return null;
    return {
      gameId: parsed.gameId,
      roomCode: parsed.roomCode,
      readOnly: Boolean(parsed.readOnly),
    };
  } catch {
    return null;
  }
}

export function saveActiveSession(session: ActiveSession | null): void {
  if (!hasLocalStorage()) return;
  if (!session) {
    window.localStorage.removeItem(STORAGE_KEYS.activeSession);
    return;
  }
  window.localStorage.setItem(STORAGE_KEYS.activeSession, JSON.stringify(session));
}

export function loadMatchHistory(): MatchHistoryEntry[] {
  if (!hasLocalStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MatchHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function upsertMatchHistory(entry: MatchHistoryEntry): MatchHistoryEntry[] {
  const current = loadMatchHistory().filter((item) => item.gameId !== entry.gameId);
  const next = [entry, ...current]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 20);
  if (hasLocalStorage()) {
    window.localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(next));
  }
  return next;
}

export function readRawJson<T>(key: string, fallback: T): T {
  if (!hasLocalStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeRawJson<T>(key: string, value: T): void {
  if (!hasLocalStorage()) return;
  window.localStorage.setItem(key, JSON.stringify(value));
}
