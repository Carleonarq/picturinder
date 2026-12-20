import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { AlbumHome } from './AlbumPicker';
import { showDialog } from './dialog';
import { GroupPicker } from './GroupPicker';
import { LastActionBar } from './LastActionBar';
import { SwipeCard, type SwipeCardHandle } from './SwipeCard';
import { BORDER, colors } from './theme';
import type { AlbumInfo, AlbumRef, DeckSource, Item, SwipeDirection } from './types';
import { ACTIONS, Dot, Glyph, Pill, Txt, type GlyphName } from './ui';
import { useDeck } from './useDeck';

/** Lo que cambia entre el modo Fotos y el modo Correo. */
export type ModeConfig<T extends Item> = {
  source: DeckSource<T>;
  /** Qué se ve dentro de cada tarjeta. */
  renderCard: (item: T) => ReactNode;
  /** "Guardada" (foto) o "Guardado" (correo). */
  fem: boolean;
  /** Pantalla para elegir carpeta / bandeja. */
  home: {
    title: string;
    subtitle: string;
    load: () => Promise<AlbumInfo[]>;
    defaultTitle: string;
    defaultCount?: () => Promise<number>;
    extra?: ReactNode;
  };
  /** Etiqueta sobre el nombre de la carpeta, arriba: "Álbum" / "Bandeja". */
  albumLabel: string;
  /** Nombres de los grupos que ya existen. */
  loadGroupNames: () => Promise<string[]>;
  /** Texto del aviso de la papelera. */
  trashMessage: string;
  /** Vista de cuadrícula (solo fotos). */
  renderGrid?: (props: {
    album: AlbumRef | null;
    currentId: string | null;
    isReviewed: (id: string) => boolean;
    trashIds: Set<string>;
    onPick: (item: T) => void;
    onClose: () => void;
  }) => ReactNode;
  /** Volver al inicio de Zasca (elegir Fotos o Correo). */
  onExit: () => void;
};

/** Pantalla de deslizar, común a fotos y correos. */
export function Swiper<T extends Item>(cfg: ModeConfig<T>) {
  const { source } = cfg;
  const app = useDeck(source);
  const card = useRef<SwipeCardHandle>(null);
  const [picking, setPicking] = useState<T | null>(null);
  // Se empieza eligiendo carpeta / bandeja.
  const [home, setHome] = useState(true);
  const [grid, setGrid] = useState(false);

  // El botón "atrás" de Android va hacia atrás por las pantallas en vez de cerrar la app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (grid) setGrid(false);
      else if (!home) setHome(true);
      else cfg.onExit();
      return true;
    });
    return () => sub.remove();
  }, [home, grid, cfg]);

  const current = app.deck[0];

  // Cada tarjeta nueva se inclina hacia el lado contrario que la anterior y la de atrás al
  // revés: parece que la de atrás pasa delante (alternancia de tarjetas).
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (current) setTurn((t) => t + 1);
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const TILT = 2.5;
  const frontTilt = turn % 2 ? TILT : -TILT;

  const { one, many } = source.noun;
  const art = cfg.fem ? 'las' : 'los';

  const onSwipe = (dir: SwipeDirection) => {
    if (!current) return;
    Haptics.selectionAsync().catch(() => {});
    if (dir === 'right') app.keep(current);
    else if (dir === 'left') app.remove(current);
    else if (dir === 'down') setPicking(current);
    else if (dir === 'up') {
      if (app.lastGroup) app.addToGroup(current, app.lastGroup);
      else setPicking(current); // aún no hay grupo reciente
    }
  };

  const confirmRestart = () =>
    showDialog({
      title: 'Empezar de nuevo',
      message: `¿Volver a mostrar tod${cfg.fem ? 'a' : 'o'}s ${art} ${many}, también ${art} que ya has revisado?`,
      glyph: 'reset',
      color: colors.yellow,
      buttons: [
        { label: 'Empezar de nuevo', kind: 'primary', onPress: app.restart },
        { label: 'Cancelar', kind: 'cancel' },
      ],
    });

  const confirmTrash = () => {
    const n = app.trashCount;
    showDialog({
      title: n === 1 ? `¿Eliminar 1 ${one}?` : `¿Eliminar ${n} ${many}?`,
      message: cfg.trashMessage,
      glyph: 'trash',
      color: colors.delete,
      buttons: [
        { label: 'Eliminar', kind: 'primary', color: colors.delete, glyph: 'trash', onPress: app.emptyTrash },
        { label: `Recuperar${art}`, kind: 'secondary', glyph: 'undo', onPress: app.restoreTrash },
        { label: 'Cancelar', kind: 'cancel' },
      ],
    });
  };

  if (home) {
    return (
      <AlbumHome
        {...cfg.home}
        noun={source.noun}
        onBack={cfg.onExit}
        current={app.album}
        trashCount={app.trashCount}
        onTrash={confirmTrash}
        onPick={(album) => {
          if ((album?.id ?? null) !== (app.album?.id ?? null)) app.chooseAlbum(album);
          setHome(false);
        }}
      />
    );
  }

  if (grid && cfg.renderGrid) {
    return cfg.renderGrid({
      album: app.album,
      currentId: current?.id ?? null,
      isReviewed: app.isReviewed,
      trashIds: app.trashIds,
      onClose: () => setGrid(false),
      onPick: (item) => {
        app.startFrom(item);
        setGrid(false);
      },
    });
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Pressable onPress={() => setHome(true)} style={styles.albumBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Cambiar de carpeta">
          <Txt weight="bold" style={styles.albumLabel}>
            {cfg.albumLabel}
          </Txt>
          <View style={styles.albumRow}>
            <Txt weight="heavy" style={styles.logo} numberOfLines={1}>
              {app.album?.title ?? cfg.home.defaultTitle}
            </Txt>
            <Glyph name="down" size={20} />
          </View>
        </Pressable>
        {app.trashCount > 0 && (
          <Pressable onPress={confirmTrash} hitSlop={8} style={styles.trashBtn} accessibilityLabel={`Papelera: ${app.trashCount} ${many}`}>
            {app.applying ? <ActivityIndicator size="small" color={colors.ink} /> : <Glyph name="trash" size={20} />}
            <Txt weight="heavy" style={styles.trashCount}>
              {app.trashCount}
            </Txt>
          </Pressable>
        )}
        <Pressable onPress={() => setHome(true)} hitSlop={8} style={styles.headerBtn} accessibilityLabel="Cambiar de carpeta">
          <Glyph name="folder" size={22} />
        </Pressable>
        {cfg.renderGrid && (
          <Pressable onPress={() => setGrid(true)} hitSlop={8} style={styles.headerBtn} accessibilityLabel="Ver la galería">
            <Glyph name="grid" size={22} />
          </Pressable>
        )}
      </View>

      <View style={styles.stage}>
        {!app.ready || (!current && !app.exhausted) ? (
          <ActivityIndicator color={colors.ink} size="large" />
        ) : !current ? (
          <View style={styles.done}>
            <Dot glyph="smile" color={colors.yellow} size={150} />
            <Txt weight="heavy" style={styles.doneTitle}>
              ¡Listo!
            </Txt>
            <Txt style={styles.subtitle}>
              {`Has revisado todo «${app.album?.title ?? cfg.home.defaultTitle}».`}
            </Txt>
            <View style={{ gap: 10, alignSelf: 'stretch' }}>
              <Pill label="Cambiar de carpeta" glyph="down" onPress={() => setHome(true)} />
              <Pill label="Empezar de nuevo" glyph="reset" onPress={confirmRestart} />
            </View>
          </View>
        ) : (
          <>
            {/* Tarjeta amarilla de atrás, inclinada al revés que la de delante */}
            <View style={[styles.under, { transform: [{ rotate: `${-frontTilt}deg` }] }]} />
            <SwipeCard key={current.id} ref={card} upLabel={app.lastGroup} onSwipe={onSwipe} tilt={frontTilt}>
              {cfg.renderCard(current)}
            </SwipeCard>
            {/* Qué pasó con la última tarjeta + Deshacer, flotando encima */}
            <View style={styles.statusFloat} pointerEvents="box-none">
              <LastActionBar status={app.status} canUndo={app.canUndo} onUndo={app.undo} fem={cfg.fem} />
            </View>
          </>
        )}
      </View>

      <View style={styles.buttons}>
        <ActionButton {...ACTIONS.delete} size={72} disabled={!current} onPress={() => card.current?.swipe('left')} />
        <ActionButton {...ACTIONS.group} size={58} disabled={!current} onPress={() => card.current?.swipe('down')} />
        <ActionButton {...ACTIONS.again} label="Último" size={58} disabled={!current} onPress={() => card.current?.swipe('up')} />
        <ActionButton {...ACTIONS.keep} size={72} disabled={!current} onPress={() => card.current?.swipe('right')} />
      </View>

      <GroupPicker
        visible={picking !== null}
        recentGroups={app.groups}
        loadNames={cfg.loadGroupNames}
        onCancel={() => setPicking(null)}
        onPick={(group) => {
          if (picking) app.addToGroup(picking, group);
          setPicking(null);
        }}
      />
    </View>
  );
}

function ActionButton(props: { glyph: GlyphName; color: string; label: string; size: number; disabled?: boolean; onPress: () => void }) {
  return (
    <View style={styles.action}>
      <Dot glyph={props.glyph} color={props.color} size={props.size} disabled={props.disabled} onPress={props.onPress} />
      <Txt weight="bold" style={styles.actionLabel}>
        {props.label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: 18, color: colors.muted, marginTop: 4, marginBottom: 24, textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 8 },
  albumBtn: { flex: 1, minWidth: 0 },
  albumLabel: { fontSize: 12, color: colors.muted, textTransform: 'uppercase', letterSpacing: 1 },
  albumRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  logo: { fontSize: 22, letterSpacing: -0.9, flexShrink: 1 },
  trashBtn: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 21,
    borderWidth: BORDER,
    borderColor: colors.ink,
    backgroundColor: colors.delete,
  },
  trashCount: { fontSize: 17 },
  headerBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: BORDER,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: { flex: 1, marginHorizontal: 20, marginTop: 8, marginBottom: 18, alignItems: 'center', justifyContent: 'center' },
  // Tarjeta amarilla de fondo, como un montón de tarjetas
  under: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 28,
    backgroundColor: colors.yellow,
    borderWidth: BORDER,
    borderColor: colors.ink,
  },
  statusFloat: { position: 'absolute', left: -8, right: -8, bottom: 14 },
  done: { alignItems: 'center', gap: 6 },
  doneTitle: { fontSize: 48, letterSpacing: -2, marginTop: 16 },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'flex-end',
    paddingTop: 14,
    paddingBottom: 10,
  },
  action: { alignItems: 'center', gap: 6, width: 80 },
  actionLabel: { fontSize: 13 },
});
