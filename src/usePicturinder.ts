import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { UNDO_MS } from './LastActionBar';
import { applyOps, PhotoPager, resolveUri } from './media';
import { storage } from './storage';
import type { Action, AlbumRef, Photo, QueuedOp, Status } from './types';

/**
 * Los borrados y movimientos se aplican en cuanto pasa el tiempo de Deshacer.
 * Si se va rápido, se juntan y el sistema pregunta una sola vez (un aviso por lote).
 */
export const APPLY_EVERY = 1;
const PAGE = 40;
const MIN_DECK = 6;

export function usePicturinder(enabled: boolean) {
  const [ready, setReady] = useState(false);
  const [deck, setDeck] = useState<Photo[]>([]);
  const [exhausted, setExhausted] = useState(false);
  const [status, setStatusRaw] = useState<Status | null>(null);
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** El aviso flotante se muestra y se quita solo a los UNDO_MS. */
  const setStatus = useCallback((s: Status | null) => {
    if (statusTimer.current) clearTimeout(statusTimer.current);
    setStatusRaw(s);
    if (s) statusTimer.current = setTimeout(() => setStatusRaw(null), UNDO_MS);
  }, []);
  const [pending, setPending] = useState<Action | null>(null);
  const [queue, setQueue] = useState<QueuedOp[]>([]);
  const [applying, setApplying] = useState(false);
  const [lastGroup, setLastGroup] = useState<string | null>(null);
  const [groups, setGroups] = useState<string[]>([]);
  const [album, setAlbumState] = useState<AlbumRef | null>(null);
  const [loadTick, setLoadTick] = useState(0);

  const reviewed = useRef(new Set<string>());
  const pager = useRef(new PhotoPager());
  const loading = useRef(false);
  const pendingRef = useRef<Action | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueRef = useRef<QueuedOp[]>([]);

  const updateQueue = useCallback((fn: (q: QueuedOp[]) => QueuedOp[]) => {
    queueRef.current = fn(queueRef.current);
    storage.saveQueue(queueRef.current);
    setQueue(queueRef.current);
  }, []);

  // --- Carga inicial ------------------------------------------------------
  useEffect(() => {
    if (!enabled) return;
    (async () => {
      const [rev, q, lg, gs, al] = await Promise.all([
        storage.loadReviewed(),
        storage.loadQueue(),
        storage.loadLastGroup(),
        storage.loadGroups(),
        storage.loadAlbum(),
      ]);
      setAlbumState(al);
      pager.current = new PhotoPager(al?.id ?? null);
      reviewed.current = new Set(rev);
      queueRef.current = q;
      setQueue(q);
      setLastGroup(lg);
      setGroups(gs);
      setReady(true);
    })();
  }, [enabled]);

  const loadMore = useCallback(async () => {
    if (loading.current || pager.current.exhausted) return;
    loading.current = true;
    const p = pager.current;
    try {
      // Saltamos las ya revisadas; seguimos pidiendo hasta tener algo o agotar la galería.
      let added: Photo[] = [];
      while (added.length === 0 && !pager.current.exhausted) {
        const page = await p.next(PAGE);
        added = page.filter((ph) => !reviewed.current.has(ph.id));
      }
      if (p !== pager.current) return; // se cambió de álbum mientras cargaba
      setDeck((d) => {
        const ids = new Set(d.map((p) => p.id));
        return [...d, ...added.filter((p) => !ids.has(p.id))];
      });
    } catch (e) {
      Alert.alert('No se pudieron leer las fotos', String(e));
    } finally {
      loading.current = false;
      setExhausted(pager.current.exhausted);
      setLoadTick((t) => t + 1);
    }
  }, []);

  useEffect(() => {
    if (ready && deck.length < MIN_DECK && !exhausted) loadMore();
  }, [ready, deck.length, exhausted, loadMore, loadTick]);

  // Precarga de las siguientes fotos para que el cambio sea instantáneo.
  useEffect(() => {
    deck.slice(0, 3).forEach((p) => resolveUri(p.id).catch(() => {}));
  }, [deck]);

  // --- Aplicar cambios en la galería por lotes ---------------------------
  const applyNow = useCallback(async () => {
    const ops = queueRef.current;
    if (ops.length === 0 || applying) return;
    setApplying(true);
    try {
      const failed = await applyOps(ops);
      const done = new Set(ops);
      updateQueue((q) => q.filter((op) => !done.has(op)));
      if (failed.length > 0) {
        // Las que no se aplicaron vuelven a aparecer la próxima vez.
        failed.forEach((op) => reviewed.current.delete(op.id));
        storage.saveReviewed(reviewed.current);
        Alert.alert(
          'Algunos cambios no se aplicaron',
          `${failed.length} foto(s) no se pudieron borrar o mover (¿cancelaste el aviso del sistema?). Volverán a aparecer la próxima vez que abras la app.`,
        );
      }
    } finally {
      setApplying(false);
    }
  }, [applying, updateQueue]);

  const deckDone = deck.length === 0 && exhausted;
  useEffect(() => {
    if (!ready || applying || pending) return;
    if (queue.length >= APPLY_EVERY || (deckDone && queue.length > 0)) applyNow();
  }, [ready, applying, pending, queue.length, deckDone, applyNow]);

  // Cambios que quedaron sin aplicar la última vez que se cerró la app.
  const startupApplied = useRef(false);
  useEffect(() => {
    if (ready && !startupApplied.current) {
      startupApplied.current = true;
      if (queueRef.current.length > 0) applyNow();
    }
  }, [ready, applyNow]);

  // --- Acciones -----------------------------------------------------------
  const commitPending = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const action = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    if (!action) return;
    if (action.kind === 'delete') updateQueue((q) => [...q, { kind: 'delete', id: action.photo.id }]);
    if (action.kind === 'group')
      updateQueue((q) => [...q, { kind: 'group', id: action.photo.id, group: action.group }]);
  }, [updateQueue]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const act = useCallback(
    (action: Action) => {
      commitPending(); // solo se puede deshacer la última
      reviewed.current.add(action.photo.id);
      storage.saveReviewed(reviewed.current);
      setDeck((d) => d.filter((p) => p.id !== action.photo.id));
      if (action.kind === 'group') {
        setLastGroup(action.group);
        storage.saveLastGroup(action.group);
        setGroups((gs) => {
          const next = [action.group, ...gs.filter((g) => g !== action.group)];
          storage.saveGroups(next);
          return next;
        });
      }
      pendingRef.current = action;
      setPending(action);
      setStatus(action);
      timer.current = setTimeout(commitPending, UNDO_MS);
    },
    [commitPending],
  );

  const undo = useCallback(() => {
    const action = pendingRef.current;
    if (!action) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pendingRef.current = null;
    setPending(null);
    reviewed.current.delete(action.photo.id);
    storage.saveReviewed(reviewed.current);
    setDeck((d) => [action.photo, ...d.filter((p) => p.id !== action.photo.id)]);
    if (action.kind === 'group') {
      setLastGroup(action.previousGroup);
      storage.saveLastGroup(action.previousGroup);
    }
    setStatus({ kind: 'undo', at: Date.now() });
  }, []);

  const keep = (photo: Photo) => act({ kind: 'keep', photo, at: Date.now() });
  const remove = (photo: Photo) => act({ kind: 'delete', photo, at: Date.now() });
  const addToGroup = (photo: Photo, group: string) =>
    act({ kind: 'group', photo, group, previousGroup: lastGroup, at: Date.now() });

  /** Vuelve a mostrar todas las fotos (olvida las revisadas). */
  const restart = useCallback(() => {
    commitPending();
    const queued = new Set(queueRef.current.map((op) => op.id));
    reviewed.current = new Set([...reviewed.current].filter((id) => queued.has(id)));
    storage.saveReviewed(reviewed.current);
    pager.current = new PhotoPager(album?.id ?? null);
    setExhausted(false);
    setDeck([]);
    setStatus(null);
  }, [commitPending, album]);

  /** Cambia el álbum que se revisa (null = todas las fotos). */
  const chooseAlbum = useCallback(
    (next: AlbumRef | null) => {
      commitPending();
      setAlbumState(next);
      storage.saveAlbum(next);
      pager.current = new PhotoPager(next?.id ?? null);
      setExhausted(false);
      setDeck([]);
      setStatus(null);
    },
    [commitPending],
  );

  return {
    ready,
    album,
    chooseAlbum,
    deck,
    exhausted,
    status,
    canUndo: pending !== null,
    queued: queue.length,
    applying,
    lastGroup,
    groups,
    keep,
    remove,
    addToGroup,
    undo,
    applyNow,
    restart,
  };
}
