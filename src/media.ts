import { Album, AlbumType, Asset, AssetField, MediaType, Query } from 'expo-media-library';

import type { AlbumRef, Photo, QueuedOp } from './types';

/**
 * Lee la galería de la más reciente a la más antigua, por páginas.
 * Usa la fecha de creación como cursor (en vez de un offset) para que
 * borrar fotos no desplace las páginas siguientes.
 */
export class PhotoPager {
  private seen = new Set<string>();
  private cursor: number | null = null;
  private seenAtCursor = 0;
  exhausted = false;

  /**
   * Sin álbum: todas las fotos del móvil.
   * Con `from`: empieza justo después de esa foto (la propia foto ya se muestra aparte).
   */
  constructor(
    private albumId: string | null = null,
    from?: Photo,
  ) {
    if (from) {
      this.seen.add(from.id);
      if (from.creationTime !== null) {
        this.cursor = from.creationTime;
        this.seenAtCursor = 1;
      }
    }
  }

  async next(size: number): Promise<Photo[]> {
    if (this.exhausted) return [];
    let query = new Query()
      .eq(AssetField.MEDIA_TYPE, MediaType.IMAGE)
      .orderBy({ key: AssetField.CREATION_TIME, ascending: false });
    if (this.albumId) query = query.album(new Album(this.albumId));
    if (this.cursor !== null) query = query.lte(AssetField.CREATION_TIME, this.cursor);
    const limit = size + this.seenAtCursor;
    const rows = await query.limit(limit).exeForMetadata();
    if (rows.length < limit) this.exhausted = true;

    const fresh: Photo[] = [];
    for (const row of rows) {
      if (this.seen.has(row.id)) continue;
      this.seen.add(row.id);
      fresh.push({ id: row.id, creationTime: row.creationTime });
      if (row.creationTime === null) continue;
      if (this.cursor === null || row.creationTime < this.cursor) {
        this.cursor = row.creationTime;
        this.seenAtCursor = 1;
      } else if (row.creationTime === this.cursor) {
        this.seenAtCursor += 1;
      }
    }
    // Página llena de fotos ya vistas: no hay forma de avanzar más.
    if (fresh.length === 0 && !this.exhausted) this.exhausted = true;
    return fresh;
  }
}

/** Todas las fotos de una carpeta (o del móvil), de la más reciente a la más antigua. Solo datos ligeros. */
export async function listAlbumPhotos(albumId: string | null): Promise<Photo[]> {
  let query = new Query()
    .eq(AssetField.MEDIA_TYPE, MediaType.IMAGE)
    .orderBy({ key: AssetField.CREATION_TIME, ascending: false });
  if (albumId) query = query.album(new Album(albumId));
  const rows = await query.exeForMetadata();
  return rows.map((r) => ({ id: r.id, creationTime: r.creationTime }));
}

const uriCache = new Map<string, Promise<string>>();

/** URI que se puede mostrar en pantalla (en iOS hay que resolverla). */
export function resolveUri(id: string): Promise<string> {
  let uri = uriCache.get(id);
  if (!uri) {
    uri = new Asset(id).getUri().catch((error) => {
      uriCache.delete(id);
      throw error;
    });
    uriCache.set(id, uri);
  }
  return uri;
}

/** Hace `fn` sobre cada elemento, como mucho `n` a la vez (para no saturar el móvil). */
async function mapLimit<T, R>(items: T[], n: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}

/**
 * Carpetas del móvil que tienen fotos, con su número de elementos, de más a menos.
 * Ojo: en Android, getAlbumsMetadata devuelve una fila POR ARCHIVO, así que hay que
 * quitar los repetidos antes de hacer nada más.
 */
export async function listAlbums(): Promise<(AlbumRef & { count: number })[]> {
  const unique = new Map<string, string>();
  for (const a of await Album.getAlbumsMetadata()) {
    if (a.type === AlbumType.SMART_ALBUM || !a.id || unique.has(a.id)) continue;
    unique.set(a.id, a.title || 'Sin nombre');
  }
  const albums = await mapLimit([...unique], 6, async ([id, title]) => {
    const album = new Album(id);
    // ¿Tiene al menos una foto? (descarta carpetas de documentos, audio...)
    const hasPhoto = await new Query()
      .eq(AssetField.MEDIA_TYPE, MediaType.IMAGE)
      .album(album)
      .limit(1)
      .exeForMetadata()
      .then((r) => r.length > 0)
      .catch(() => false);
    const count = hasPhoto ? await album.getAssetCount().catch(() => 0) : 0;
    return { id, title, count, hasPhoto };
  });
  return albums
    .filter((a) => a.hasPhoto)
    .map(({ id, title, count }) => ({ id, title, count }))
    .sort((a, b) => b.count - a.count);
}

/** Nombres de los álbumes del móvil (sin los automáticos de iOS). */
export async function listAlbumTitles(): Promise<string[]> {
  const albums = await Album.getAlbumsMetadata();
  const titles = albums
    .filter((a) => a.type !== AlbumType.SMART_ALBUM)
    .map((a) => a.title)
    .filter(Boolean);
  return [...new Set(titles)].sort((a, b) => a.localeCompare(b));
}

/**
 * Aplica en la galería los borrados y movimientos acumulados.
 * El sistema puede pedir confirmación (una vez por lote).
 * Devuelve las operaciones que no se pudieron aplicar.
 */
export async function applyOps(ops: QueuedOp[]): Promise<QueuedOp[]> {
  const failed: QueuedOp[] = [];

  const byGroup = new Map<string, QueuedOp[]>();
  for (const op of ops) {
    if (op.kind !== 'group') continue;
    byGroup.set(op.group, [...(byGroup.get(op.group) ?? []), op]);
  }
  for (const [title, groupOps] of byGroup) {
    const assets = groupOps.map((op) => new Asset(op.id));
    try {
      const album = await Album.get(title);
      if (album) await album.add(assets);
      else await Album.create(title, assets, true);
    } catch {
      failed.push(...groupOps);
    }
  }

  const deletes = ops.filter((op) => op.kind === 'delete');
  if (deletes.length > 0) {
    try {
      await Asset.delete(deletes.map((op) => new Asset(op.id)));
    } catch {
      failed.push(...deletes);
    }
  }

  return failed;
}
