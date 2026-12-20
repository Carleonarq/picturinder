import {
  InterTight_600SemiBold,
  InterTight_700Bold,
  InterTight_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter-tight';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Linking, Pressable, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { DialogHost, showDialog } from './src/dialog';
import {
  inboxCount,
  listLabelNames,
  listMailboxes,
  mailSource,
  restoreSession,
  signIn,
  signOut,
  type GmailAccount,
} from './src/gmail';
import { MailCard } from './src/MailCard';
import { listAlbums, listAlbumTitles } from './src/media';
import { usePhotoPermission } from './src/permissions';
import { PhotoGrid } from './src/PhotoGrid';
import { photoSource } from './src/photoSource';
import { PhotoView } from './src/SwipeCard';
import { Swiper } from './src/Swiper';
import { BORDER, colors } from './src/theme';
import type { Mail, Photo } from './src/types';
import { ACTIONS, Dot, Glyph, Pill, Txt, type GlyphName } from './src/ui';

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

type Mode = 'photos' | 'mail';

function Root() {
  const [mode, setMode] = useState<Mode | null>(null);
  if (mode === 'photos') return <PhotosMode onExit={() => setMode(null)} />;
  if (mode === 'mail') return <MailMode onExit={() => setMode(null)} />;
  return <ModeHome onPick={setMode} />;
}

/** Inicio de Zasca: el nombre, los cuatro gestos y elegir Fotos o Correo. */
function ModeHome({ onPick }: { onPick: (m: Mode) => void }) {
  const gestures: { glyph: GlyphName; color: string; label: string }[] = [
    { glyph: 'left', color: ACTIONS.delete.color, label: 'Papelera' },
    { glyph: 'right', color: ACTIONS.keep.color, label: 'Guardar' },
    { glyph: 'down', color: ACTIONS.group.color, label: 'Grupo' },
    { glyph: 'up', color: ACTIONS.again.color, label: 'Último' },
  ];
  return (
    <View style={styles.page}>
      <View>
        <Txt weight="heavy" style={styles.bigTitle}>
          Zasca
        </Txt>
        <Txt style={styles.tagline}>Un gesto y ¡zasca!, decidido.</Txt>
        <View style={styles.legend}>
          {gestures.map((g) => (
            <View key={g.label} style={styles.legendItem}>
              <Dot glyph={g.glyph} color={g.color} size={52} />
              <Txt weight="bold" style={styles.legendLabel}>
                {g.label}
              </Txt>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.modes}>
        <ModeTile glyph="photo" color={colors.yellow} title="Fotos" text="Ordena la galería del móvil" onPress={() => onPick('photos')} />
        <ModeTile glyph="mail" color={colors.group} title="Correo" text="Limpia tu Gmail" onPress={() => onPick('mail')} />
      </View>
    </View>
  );
}

function ModeTile(props: { glyph: GlyphName; color: string; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable onPress={props.onPress} style={({ pressed }) => [styles.modeTile, { backgroundColor: props.color }, pressed && { transform: [{ scale: 0.97 }] }]}>
      <View style={styles.modeIcon}>
        <Glyph name={props.glyph} size={34} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt weight="heavy" style={styles.modeTitle}>
          {props.title}
        </Txt>
        <Txt weight="bold" style={styles.modeText}>
          {props.text}
        </Txt>
      </View>
      <Glyph name="right" size={28} />
    </Pressable>
  );
}

/** Pantalla intermedia con un botón (pedir permiso, conectar Gmail…). */
function Gate(props: { title: string; text: string; glyph: GlyphName; color: string; button: string; onPress: () => void; note?: string; busy?: boolean; onBack: () => void }) {
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      props.onBack();
      return true;
    });
    return () => sub.remove();
  }, [props]);
  return (
    <View style={styles.page}>
      <Pressable onPress={props.onBack} hitSlop={10} style={styles.back}>
        <Glyph name="left" size={20} />
        <Txt weight="heavy" style={{ fontSize: 15 }}>
          Zasca
        </Txt>
      </Pressable>
      <View style={styles.gateCenter}>
        <Dot glyph={props.glyph} color={props.color} size={140} />
        <Txt weight="heavy" style={styles.gateTitle}>
          {props.title}
        </Txt>
        <Txt style={styles.gateText}>{props.text}</Txt>
      </View>
      <View style={{ gap: 12 }}>
        {props.note && <Txt style={styles.note}>{props.note}</Txt>}
        {props.busy ? <ActivityIndicator color={colors.ink} /> : <Pill label={props.button} onPress={props.onPress} style={{ alignSelf: 'stretch' }} />}
      </View>
    </View>
  );
}

// ---------- Modo Fotos ----------

function PhotosMode({ onExit }: { onExit: () => void }) {
  const [permission, requestPermission] = usePhotoPermission();
  if (!permission) return <ActivityIndicator style={{ flex: 1 }} color={colors.ink} />;
  if (!permission.granted) {
    return (
      <Gate
        title="Tus fotos"
        text="Para ordenar tus fotos, Zasca necesita acceso a la galería. Todo ocurre en tu móvil: no se sube nada."
        glyph="photo"
        color={colors.yellow}
        note={permission.canAskAgain ? undefined : 'El acceso a las fotos está desactivado. En Ajustes, entra en Permisos → Fotos y vídeos y elige «Permitir todo».'}
        button={permission.canAskAgain ? 'Dar acceso a mis fotos' : 'Abrir ajustes'}
        onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
        onBack={onExit}
      />
    );
  }
  return (
    <Swiper<Photo>
      source={photoSource}
      renderCard={(photo) => <PhotoView photo={photo} />}
      fem
      albumLabel="Álbum"
      home={{ title: 'Fotos', subtitle: '¿Qué carpeta quieres ordenar?', load: listAlbums, defaultTitle: 'Todas las fotos' }}
      loadGroupNames={listAlbumTitles}
      trashMessage="Se borrarán de la galería del móvil. Si prefieres, puedes recuperarlas para decidir otra vez."
      renderGrid={(p) => <PhotoGrid {...p} />}
      onExit={onExit}
    />
  );
}

// ---------- Modo Correo ----------

function MailMode({ onExit }: { onExit: () => void }) {
  const [account, setAccount] = useState<GmailAccount | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    restoreSession()
      .then(setAccount)
      .catch(() => setAccount(null));
  }, []);

  const connect = async () => {
    setBusy(true);
    try {
      const acc = await signIn();
      if (acc) setAccount(acc);
    } catch (e) {
      showDialog({ title: 'No se pudo conectar con Gmail', message: (e as Error).message, glyph: 'mail', color: colors.delete });
    } finally {
      setBusy(false);
    }
  };

  const disconnect = () =>
    showDialog({
      title: '¿Desconectar Gmail?',
      message: account ? `Zasca dejará de acceder a ${account.email}.` : undefined,
      glyph: 'mail',
      color: colors.group,
      buttons: [
        {
          label: 'Desconectar',
          kind: 'primary',
          onPress: async () => {
            await signOut();
            setAccount(null);
          },
        },
        { label: 'Cancelar', kind: 'cancel' },
      ],
    });

  if (account === undefined) return <ActivityIndicator style={{ flex: 1 }} color={colors.ink} />;
  if (account === null) {
    return (
      <Gate
        title="Tu correo"
        text="Conecta tu cuenta de Gmail para ordenar tus correos. Zasca habla directamente con Gmail desde tu móvil, sin servidores intermedios, y lo que elimines va a la Papelera de Gmail (30 días para recuperarlo)."
        glyph="mail"
        color={colors.group}
        button="Conectar con Gmail"
        busy={busy}
        onPress={connect}
        onBack={onExit}
      />
    );
  }
  return (
    <Swiper<Mail>
      source={mailSource}
      renderCard={(mail) => <MailCard mail={mail} />}
      fem={false}
      albumLabel="Bandeja"
      home={{
        title: 'Correo',
        subtitle: '¿Qué bandeja quieres ordenar?',
        load: listMailboxes,
        defaultTitle: 'Recibidos',
        defaultCount: inboxCount,
        extra: (
          <Pressable onPress={disconnect} style={styles.account}>
            <Glyph name="mail" size={18} />
            <Txt weight="bold" style={{ flex: 1 }} numberOfLines={1}>
              {account.email}
            </Txt>
            <Txt weight="bold" style={{ color: colors.muted, fontSize: 13 }}>
              Desconectar
            </Txt>
          </Pressable>
        ),
      }}
      loadGroupNames={listLabelNames}
      trashMessage="Irán a la Papelera de Gmail, donde puedes recuperarlos durante 30 días. Si prefieres, puedes recuperarlos ahora para decidir otra vez."
      onExit={onExit}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  page: { flex: 1, padding: 24, justifyContent: 'space-between' },
  bigTitle: { fontSize: 72, letterSpacing: -3.5, lineHeight: 76, marginTop: 8 },
  tagline: { fontSize: 18, color: colors.muted, marginTop: 2 },
  legend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 28 },
  legendItem: { alignItems: 'center', gap: 6, width: 72 },
  legendLabel: { fontSize: 13 },
  modes: { gap: 14 },
  modeTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 18,
    borderRadius: 28,
    borderWidth: BORDER,
    borderColor: colors.ink,
  },
  modeIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.paper,
    borderWidth: BORDER,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTitle: { fontSize: 30, letterSpacing: -1 },
  modeText: { fontSize: 14 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  gateCenter: { alignItems: 'center', gap: 14 },
  gateTitle: { fontSize: 40, letterSpacing: -1.6, marginTop: 8 },
  gateText: { fontSize: 17, lineHeight: 24, color: colors.muted, textAlign: 'center' },
  note: { fontSize: 15, lineHeight: 21, textAlign: 'center' },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.paper,
    borderWidth: BORDER,
    borderColor: colors.ink,
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
});
