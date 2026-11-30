import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';

import { listAlbums } from './media';
import { BORDER, colors, tileColor } from './theme';
import type { AlbumRef } from './types';
import { Glyph, Txt } from './ui';

type Item = { album: AlbumRef | null; title: string; count?: number };

type Props = {
  visible: boolean;
  current: AlbumRef | null;
  onPick: (album: AlbumRef | null) => void;
  onCancel: () => void;
};

/** Elegir qué álbum se revisa: todas las fotos o uno concreto. */
export function AlbumPicker({ visible, current, onPick, onCancel }: Props) {
  const [albums, setAlbums] = useState<Item[] | null>(null);

  useEffect(() => {
    if (!visible) return;
    setAlbums(null);
    listAlbums()
      .then((list) => setAlbums(list.map((a) => ({ album: { id: a.id, title: a.title }, title: a.title, count: a.count }))))
      .catch(() => setAlbums([]));
  }, [visible]);

  const items: Item[] = [{ album: null, title: 'Todas las fotos' }, ...(albums ?? [])];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={styles.sheet}>
          <View style={styles.titleRow}>
            <Txt weight="heavy" style={styles.title}>
              ¿Qué álbum revisas?
            </Txt>
            <Pressable onPress={onCancel} hitSlop={12} style={styles.close}>
              <Glyph name="x" size={20} />
            </Pressable>
          </View>

          <FlatList
            data={items}
            keyExtractor={(it) => it.album?.id ?? 'all'}
            numColumns={2}
            columnWrapperStyle={{ gap: 10 }}
            contentContainerStyle={{ gap: 10, paddingBottom: 8 }}
            style={{ flexGrow: 0 }}
            ListFooterComponent={albums === null ? <ActivityIndicator color={colors.ink} style={{ marginTop: 16 }} /> : undefined}
            renderItem={({ item, index }) => {
              const selected = (item.album?.id ?? null) === (current?.id ?? null);
              return (
                <Pressable
                  onPress={() => onPick(item.album)}
                  style={({ pressed }) => [
                    styles.tile,
                    { backgroundColor: tileColor(index) },
                    selected && styles.selected,
                    pressed && { transform: [{ scale: 0.96 }] },
                  ]}
                >
                  <Txt weight="heavy" style={styles.tileText} numberOfLines={2}>
                    {item.title}
                  </Txt>
                  <View style={styles.tileFoot}>
                    <Txt weight="bold" style={styles.count}>
                      {item.count !== undefined ? item.count.toLocaleString('es-ES') : 'Todo'}
                    </Txt>
                    {selected && <Txt weight="heavy" style={styles.now}>Ahora</Txt>}
                  </View>
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(17,17,17,0.5)' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderWidth: BORDER,
    borderBottomWidth: 0,
    borderColor: colors.ink,
    padding: 20,
    paddingBottom: 36,
    maxHeight: '85%',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 28, letterSpacing: -0.8, flex: 1 },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: BORDER,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tile: {
    flex: 1,
    maxWidth: '49%',
    aspectRatio: 1.35,
    borderRadius: 22,
    padding: 14,
    justifyContent: 'space-between',
  },
  selected: { borderWidth: BORDER, borderColor: colors.ink },
  tileText: { fontSize: 18, letterSpacing: -0.3 },
  tileFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontSize: 14 },
  now: { fontSize: 12, backgroundColor: colors.ink, color: colors.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
});
