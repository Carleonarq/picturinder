import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AlbumRef, QueuedOp } from './types';

const KEYS = {
  reviewed: 'picturinder.reviewed',
  queue: 'picturinder.queue',
  lastGroup: 'picturinder.lastGroup',
  groups: 'picturinder.groups',
  album: 'picturinder.album',
} as const;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
}

export const storage = {
  /** IDs de fotos ya revisadas (no vuelven a aparecer). */
  loadReviewed: () => readJson<string[]>(KEYS.reviewed, []),
  saveReviewed: (ids: Set<string>) => writeJson(KEYS.reviewed, [...ids]),

  /** Borrados y movimientos a grupos aún sin aplicar en la galería. */
  loadQueue: () => readJson<QueuedOp[]>(KEYS.queue, []),
  saveQueue: (ops: QueuedOp[]) => writeJson(KEYS.queue, ops),

  loadLastGroup: () => readJson<string | null>(KEYS.lastGroup, null),
  saveLastGroup: (group: string | null) => writeJson(KEYS.lastGroup, group),

  /** Grupos usados desde la app, del más reciente al más antiguo. */
  loadGroups: () => readJson<string[]>(KEYS.groups, []),
  saveGroups: (groups: string[]) => writeJson(KEYS.groups, groups),

  /** Álbum que se está revisando (null = todas las fotos). */
  loadAlbum: () => readJson<AlbumRef | null>(KEYS.album, null),
  saveAlbum: (album: AlbumRef | null) => writeJson(KEYS.album, album),
};
