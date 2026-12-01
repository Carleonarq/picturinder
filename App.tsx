import {
  InterTight_600SemiBold,
  InterTight_700Bold,
  InterTight_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter-tight';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Linking, Pressable, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { AlbumHome } from './src/AlbumPicker';
import { DialogHost, showDialog } from './src/dialog';
import { GroupPicker } from './src/GroupPicker';
import { LastActionBar } from './src/LastActionBar';
import { PhotoGrid } from './src/PhotoGrid';
import { usePhotoPermission } from './src/permissions';
import { SwipeCard, type SwipeCardHandle } from './src/SwipeCard';
import { BORDER, colors } from './src/theme';
import type { Photo, SwipeDirection } from './src/types';
import { ACTIONS, Dot, Glyph, Pill, Txt, type GlyphName } from './src/ui';
import { usePicturinder } from './src/usePicturinder';

export default function App() {
  const [fontsLoaded] = useFonts({ InterTight_600SemiBold, InterTight_700Bold, InterTight_800ExtraBold });
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <DialogHost />
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <SafeAreaView style={styles.screen}>
          {fontsLoaded ? <Root /> : <ActivityIndicator style={{ flex: 1 }} color={colors.ink} />}
        </SafeAreaView>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Root() {
  const [permission, requestPermission] = usePhotoPermission();
  if (!permission) return <ActivityIndicator style={{ flex: 1 }} color={colors.ink} />;
  if (permission.granted) return <Swiper />;
  return (
    <Welcome
      note={permission.canAskAgain ? undefined : 'El acceso a las fotos está desactivado. En Ajustes, entra en Permisos → Fotos y vídeos y elige «Permitir todo».'}
      buttonLabel={permission.canAskAgain ? 'Dar acceso a mis fotos' : 'Abrir ajustes'}
      onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
    />
  );
}

/** Bienvenida: el nombre en grande y los cuatro gestos. */
function Welcome({ buttonLabel, onPress, note }: { buttonLabel: string; onPress: () => void; note?: string }) {
  const items: { glyph: GlyphName; color: string; label: string }[] = [
    { glyph: 'left', color: ACTIONS.delete.color, label: 'Borrar' },
    { glyph: 'right', color: ACTIONS.keep.color, label: 'Guardar' },
    { glyph: 'down', color: ACTIONS.group.color, label: 'Elegir grupo' },
    { glyph: 'up', color: ACTIONS.again.color, label: 'Último grupo' },
  ];
  return (
    <View style={styles.welcome}>
      <View>
        <Txt weight="heavy" style={styles.bigTitle}>
          Picturinder
        </Txt>
        <Txt style={[styles.subtitle, { textAlign: 'left' }]}>Una foto. Un gesto. Siguiente.</Txt>
      </View>
      <View style={styles.grid}>
        {items.map((it) => (
          <View key={it.label} style={styles.gridItem}>
            <Dot glyph={it.glyph} color={it.color} size={112} />
            <Txt weight="heavy" style={styles.gridLabel}>
              {it.label}
            </Txt>
          </View>
        ))}
      </View>
      <View style={{ gap: 12 }}>
        {note && <Txt style={styles.note}>{note}</Txt>}
        <Pill label={buttonLabel} onPress={onPress} style={{ alignSelf: 'stretch' }} />
      </View>
    </View>
  );
}

function Swiper() {
  const app = usePicturinder(true);
  const card = useRef<SwipeCardHandle>(null);
  const [picking, setPicking] = useState<Photo | null>(null);
  // Al abrir la app se empieza en la pantalla de inicio, eligiendo carpeta.
  const [home, setHome] = useState(true);
  const [grid, setGrid] = useState(false);
  // El botón "atrás" de Android vuelve a la pantalla de inicio en vez de cerrar la app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (grid) {
        setGrid(false);
        return true;
      }
      if (home) return false;
      setHome(true);
      return true;
    });
    return () => sub.remove();
  }, [home, grid]);
  const current = app.deck[0];

  // Cada foto nueva se inclina hacia el lado contrario que la anterior y la tarjeta de
  // atrás al revés: parece que la de atrás pasa delante (alternancia de tarjetas).
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (current) setTurn((t) => t + 1);
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const TILT = 2.5;
  const frontTilt = turn % 2 ? TILT : -TILT;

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
      message: '¿Volver a mostrar todas las fotos de esta carpeta, también las que ya has revisado?',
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
      title: n === 1 ? '¿Eliminar 1 foto?' : `¿Eliminar ${n} fotos?`,
      message: 'Se borrarán de la galería del móvil. Si prefieres, puedes recuperarlas para decidir otra vez.',
      glyph: 'trash',
      color: colors.delete,
      buttons: [
        { label: 'Eliminar', kind: 'primary', color: colors.delete, glyph: 'trash', onPress: app.emptyTrash },
        { label: 'Recuperarlas', kind: 'secondary', glyph: 'undo', onPress: app.restoreTrash },
        { label: 'Cancelar', kind: 'cancel' },
      ],
    });
  };

  if (home) {
    return (
      <AlbumHome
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

  if (grid) {
    return (
      <PhotoGrid
        album={app.album}
        currentId={current?.id ?? null}
        isReviewed={app.isReviewed}
        trashIds={app.trashIds}
        onClose={() => setGrid(false)}
        onPick={(photo) => {
          app.startFrom(photo);
          setGrid(false);
        }}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Pressable onPress={() => setHome(true)} style={styles.albumBtn} hitSlop={8} accessibilityRole="button" accessibilityLabel="Cambiar de álbum">
          <Txt weight="bold" style={styles.albumLabel}>
            Álbum
          </Txt>
          <View style={styles.albumRow}>
            <Txt weight="heavy" style={styles.logo} numberOfLines={1}>
              {app.album?.title ?? 'Todas las fotos'}
            </Txt>
            <Glyph name="down" size={20} />
          </View>
        </Pressable>
        {app.trashCount > 0 && (
          <Pressable onPress={confirmTrash} hitSlop={8} style={styles.trashBtn} accessibilityLabel={`Papelera: ${app.trashCount} fotos para borrar`}>
            {app.applying ? <ActivityIndicator size="small" color={colors.ink} /> : <Glyph name="trash" size={20} />}
            <Txt weight="heavy" style={styles.trashCount}>
              {app.trashCount}
            </Txt>
          </Pressable>
        )}
        <Pressable onPress={() => setHome(true)} hitSlop={8} style={styles.headerBtn} accessibilityLabel="Cambiar de carpeta">
          <Glyph name="folder" size={22} />
        </Pressable>
        <Pressable onPress={() => setGrid(true)} hitSlop={8} style={styles.headerBtn} accessibilityLabel="Ver la galería">
          <Glyph name="grid" size={22} />
        </Pressable>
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
              {app.album ? `Has revisado todo «${app.album.title}».` : 'Has revisado todas tus fotos.'}
            </Txt>
            <View style={{ gap: 10, alignSelf: 'stretch' }}>
              <Pill label="Cambiar de álbum" glyph="down" onPress={() => setHome(true)} />
              <Pill label="Empezar de nuevo" glyph="reset" onPress={confirmRestart} />
            </View>
          </View>
        ) : (
          <>
            {/* Tarjeta amarilla de atrás, inclinada al revés que la foto */}
            <View style={[styles.under, { transform: [{ rotate: `${-frontTilt}deg` }] }]} />
            <SwipeCard key={current.id} ref={card} photo={current} upLabel={app.lastGroup} onSwipe={onSwipe} tilt={frontTilt} />
            {/* Qué pasó con la última foto + Deshacer, flotando sobre la foto */}
            <View style={styles.statusFloat} pointerEvents="box-none">
              <LastActionBar status={app.status} canUndo={app.canUndo} onUndo={app.undo} />
            </View>
          </>
        )}
      </View>


      <View style={styles.buttons}>
        <ActionButton {...ACTIONS.delete} size={72} disabled={!current} onPress={() => card.current?.swipe('left')} />
        <ActionButton {...ACTIONS.group} size={58} disabled={!current} onPress={() => card.current?.swipe('down')} />
        <ActionButton
          {...ACTIONS.again}
          label="Último"
          size={58}
          disabled={!current}
          onPress={() => card.current?.swipe('up')}
        />
        <ActionButton {...ACTIONS.keep} size={72} disabled={!current} onPress={() => card.current?.swipe('right')} />
      </View>


      <GroupPicker
        visible={picking !== null}
        recentGroups={app.groups}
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
  screen: { flex: 1, backgroundColor: colors.bg },

  welcome: { flex: 1, padding: 24, justifyContent: 'space-between' },
  bigTitle: { fontSize: 54, letterSpacing: -2.5, lineHeight: 58, marginTop: 16 },
  subtitle: { fontSize: 18, color: colors.muted, marginTop: 4, marginBottom: 24, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 22 },
  gridItem: { width: '48%', alignItems: 'center', gap: 10 },
  gridLabel: { fontSize: 18 },
  note: { fontSize: 15, lineHeight: 21, textAlign: 'center' },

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
  // Tarjeta amarilla de fondo, como una pila de fotos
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
