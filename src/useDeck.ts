import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { showDialog } from './dialog';
import { UNDO_MS } from './LastActionBar';
import { makeStorage } from './storage';
import { colors } from './theme';
import type { Action, AlbumRef, DeckSource, Item, Pager, QueuedOp, Status } from './types';

const PAGE = 40;
const MIN_DECK = 6;

/**
 * La lógica común de Zasca: un montón de tarjetas que se deciden con un gesto,
 * con Deshacer, papelera que espera confirmación y grupos. La fuente (fotos o
 * correos) dice de dónde salen las tarjetas y cómo se aplican los cambios.
 */
export function useDeck<T extends Item>(source: DeckSource<T>, enabled = true) {
  const storage = useMemo(() => makeStorage(source.ns), [source.ns]);
  const [ready, setReady] = useState(false);
  const [deck, setDeck] = useState<T[]>([]);
  const [exhausted, setExhausted] = useState(false);
  const [status, setStatusRaw] = useState<Status | null>(null);
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** El aviso flotante se muestra y se quita solo a los UNDO_MS. */
  const setStatus = useCallback((s: Status | null) => {
    if (statusTimer.current) clearTimeout(statusTimer.current);
    setStatusRaw(s);
    if (s) statusTimer.current = setTimeout(() => setStatusRaw(null), UNDO_MS);
  }, []);
  const [pending, setPending] = useState<Action<T> | null>(null);
  const [queue, setQueue] = useState<QueuedOp[]>([]);
  const [applying, setApplying] = useState(false);
  const applyingRef = useRef(false);
  const [lastGroup, setLastGroup] = useState<string | null>(null);
  const [groups, setGroups] = useState<string[]>([]);
  const [album, setAlbumState] = useState<AlbumRef | null>(null);
  const [loadTick, setLoadTick] = useState(0);

  const reviewed = useRef(new Set<string>());
  const pager = useRef<Pager<T>>(source.createPager(null));
  const loading = useRef(false);
  const pendingRef = useRef<Action<T> | null>(null);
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
      pager.current = source.createPager(al?.id ?? null);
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
      let added: T[] = [];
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
      showDialog({ title: `No se pudieron leer los ${source.noun.many}`, message: String(e), glyph: 'x', color: colors.delete });
    } finally {
      loading.current = false;
      setExhausted(pager.current.exhausted);
      setLoadTick((t) => t + 1);
    }
  }, [source.noun.many]);

  useEffect(() => {
    if (ready && deck.length < MIN_DECK && !exhausted) loadMore();
  }, [ready, deck.length, exhausted, loadMore, loadTick]);

  // Precarga de las siguientes fotos para que el cambio sea instantáneo.
  useEffect(() => {
    if (source.prefetch) deck.slice(0, 3).forEach((it) => source.prefetch!(it));
  }, [deck, source]);

  // --- Aplicar cambios en la galería -------------------------------------
  // Los grupos se aplican solos. Los borrados esperan en la papelera hasta que
  // el usuario la vacía (botón de arriba): así el aviso del sistema nunca salta solo.
  const applyNow = useCallback(
    async (kind: QueuedOp['kind']) => {
      const ops = queueRef.current.filter((op) => op.kind === kind);
      if (ops.length === 0 || applyingRef.current) return;
      applyingRef.current = true;
      setApplying(true);
      try {
        const failed = await source.apply(ops);
        const done = new Set(ops.filter((op) => !failed.includes(op)));
        updateQueue((q) => q.filter((op) => !done.has(op)));
        if (failed.length > 0 && kind === 'group') {
          // Los movimientos que no se aplicaron vuelven a aparecer más adelante.
          updateQueue((q) => q.filter((op) => !failed.includes(op)));
          failed.forEach((op) => reviewed.current.delete(op.id));
          storage.saveReviewed(reviewed.current);
          showDialog({
            title: `No se pudieron mover algunos ${source.noun.many}`,
            message: `${failed.length} ${failed.length === 1 ? source.noun.one : source.noun.many} no se movieron a su grupo. Volverán a aparecer.`,
            glyph: 'x',
            color: colors.delete,
          });
        }
        // Si se cancela el borrado, las fotos siguen en la papelera para más tarde.
      } finally {
        applyingRef.current = false;
        setApplying(false);
      }
    },
    [updateQueue, source, storage],
  );

  const groupsQueued = queue.some((op) => op.kind === 'group');
  useEffect(() => {
    if (ready && !pending && groupsQueued) applyNow('group');
  }, [ready, pending, groupsQueued, applyNow]);

  // --- Acciones -----------------------------------------------------------
  const commitPending = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const action = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    if (!action) return;
    if (action.kind === 'delete') updateQueue((q) => [...q, { kind: 'delete', id: action.item.id }]);
    if (action.kind === 'group')
      updateQueue((q) => [...q, { kind: 'group', id: action.item.id, group: action.group }]);
  }, [updateQueue]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const act = useCallback(
    (action: Action<T>) => {
      commitPending(); // solo se puede deshacer la última
      reviewed.current.add(action.item.id);
      storage.saveReviewed(reviewed.current);
      setDeck((d) => d.filter((p) => p.id !== action.item.id));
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
    reviewed.current.delete(action.item.id);
    storage.saveReviewed(reviewed.current);
    setDeck((d) => [action.item, ...d.filter((p) => p.id !== action.item.id)]);
    if (action.kind === 'group') {
      setLastGroup(action.previousGroup);
      storage.saveLastGroup(action.previousGroup);
    }
    setStatus({ kind: 'undo', at: Date.now() });
  }, []);

  const keep = (item: T) => act({ kind: 'keep', item, at: Date.now() });
  const remove = (item: T) => act({ kind: 'delete', item, at: Date.now() });
  const addToGroup = (item: T, group: string) =>
    act({ kind: 'group', item, group, previousGroup: lastGroup, at: Date.now() });

  /** Vuelve a mostrar todas las fotos (olvida las revisadas). */
  const restart = useCallback(() => {
    commitPending();
    const queued = new Set(queueRef.current.map((op) => op.id));
    reviewed.current = new Set([...reviewed.current].filter((id) => queued.has(id)));
    storage.saveReviewed(reviewed.current);
    pager.current = source.createPager(album?.id ?? null);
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
      pager.current = source.createPager(next?.id ?? null);
      setExhausted(false);
      setDeck([]);
      setStatus(null);
    },
    [commitPending],
  );

  /** Borra de verdad las fotos de la papelera (el sistema puede pedir confirmación). */
  const emptyTrash = useCallback(() => {
    commitPending();
    applyNow('delete');
  }, [commitPending, applyNow]);

  /** Saca de la papelera todas las fotos: vuelven a aparecer para decidir otra vez. */
  const restoreTrash = useCallback(() => {
    commitPending();
    const ids = queueRef.current.filter((op) => op.kind === 'delete').map((op) => op.id);
    updateQueue((q) => q.filter((op) => op.kind !== 'delete'));
    ids.forEach((id) => reviewed.current.delete(id));
    storage.saveReviewed(reviewed.current);
    pager.current = source.createPager(album?.id ?? null);
    setExhausted(false);
    setDeck([]);
    setStatus(null);
  }, [commitPending, updateQueue, album]);

  /** Seguir ordenando desde una foto concreta (elegida en la galería). */
  const startFrom = useCallback(
    (item: T) => {
      commitPending();
      // Si estaba esperando en la papelera, se saca de ahí: se vuelve a decidir.
      updateQueue((q) => q.filter((op) => !(op.kind === 'delete' && op.id === item.id)));
      reviewed.current.delete(item.id);
      storage.saveReviewed(reviewed.current);
      pager.current = source.createPager(album?.id ?? null, item);
      setExhausted(false);
      setDeck([item]);
      setStatus(null);
    },
    [commitPending, updateQueue, album, setStatus],
  );

  const isReviewed = useCallback((id: string) => reviewed.current.has(id), []);
  const trashIds = new Set(queue.filter((op) => op.kind === 'delete').map((op) => op.id));
  if (pending?.kind === 'delete') trashIds.add(pending.item.id);

  const trashCount = queue.filter((op) => op.kind === 'delete').length + (pending?.kind === 'delete' ? 1 : 0);

  return {
    ready,
    trashCount,
    trashIds,
    isReviewed,
    startFrom,
    emptyTrash,
    restoreTrash,
    album,
    chooseAlbum,
    deck,
    exhausted,
    status,
    canUndo: pending !== null,
    applying,
    lastGroup,
    groups,
    keep,
    remove,
    addToGroup,
    undo,
    restart,
  };
}
