import { Image } from 'expo-image';
import { memo, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { listAlbumPhotos, resolveUri } from './media';
import { BORDER, colors } from './theme';
import type { AlbumRef, Photo } from './types';
import { Glyph, Pill, Txt } from './ui';

const COLUMNS = 3;
const GAP = 6;
const PADDING = 16;

type Props = {
  album: AlbumRef | null;
  /** Foto que se está viendo ahora: la galería se coloca en ella. */
  currentId: string | null;
  isReviewed: (id: string) => boolean;
  trashIds: Set<string>;
  onPick: (photo: Photo) => void;
  onClose: () => void;
};

/** Galería de miniaturas de la carpeta: para ver qué hay antes y después y elegir desde dónde seguir. */
export function PhotoGrid({ album, currentId, isReviewed, trashIds, onPick, onClose }: Props) {
  const { width } = useWindowDimensions();
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const size = Math.floor((width - PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const row = size + GAP;

  useEffect(() => {
    listAlbumPhotos(album?.id ?? null)
      .then(setPhotos)
      .catch((e) => setError(String((e as Error)?.message ?? e)));
  }, [album?.id]);

  const index = photos && currentId ? photos.findIndex((p) => p.id === currentId) : -1;
  // Fila de la foto actual, con una fila por encima para ver también las anteriores.
  const startRow = index > 0 ? Math.max(0, Math.floor(index / COLUMNS) - 1) : 0;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={10} style={styles.back} accessibilityLabel="Volver">
          <Glyph name="left" size={22} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Txt weight="heavy" style={styles.title} numberOfLines={1}>
            {album?.title ?? 'Todas las fotos'}
          </Txt>
          <Txt style={styles.hint}>Toca una foto para seguir desde ella</Txt>
        </View>
      </View>

      {photos === null ? (
        <View style={styles.center}>
          {error ? (
            <>
              <Txt style={{ color: colors.muted, textAlign: 'center' }}>No se pudieron leer las fotos: {error}</Txt>
              <Pill label="Volver" glyph="left" onPress={onClose} />
            </>
          ) : (
            <ActivityIndicator color={colors.ink} size="large" />
          )}
        </View>
      ) : (
        <FlatList
          data={photos}
          keyExtractor={(p) => p.id}
          numColumns={COLUMNS}
          columnWrapperStyle={{ gap: GAP }}
          contentContainerStyle={{ padding: PADDING, paddingTop: 4, gap: GAP }}
          getItemLayout={(_, i) => ({ length: row, offset: PADDING / 4 + row * i, index: i })}
          initialScrollIndex={startRow}
          initialNumToRender={COLUMNS * 8}
          windowSize={7}
          removeClippedSubviews
          renderItem={({ item }) => (
            <Thumb
              photo={item}
              size={size}
              current={item.id === currentId}
              reviewed={isReviewed(item.id)}
              inTrash={trashIds.has(item.id)}
              onPress={() => onPick(item)}
            />
          )}
        />
      )}
    </View>
  );
}

const Thumb = memo(function Thumb({
  photo,
  size,
  current,
  reviewed,
  inTrash,
  onPress,
}: {
  photo: Photo;
  size: number;
  current: boolean;
  reviewed: boolean;
  inTrash: boolean;
  onPress: () => void;
}) {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    resolveUri(photo.id)
      .then((u) => alive && setUri(u))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [photo.id]);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.thumb,
        { width: size, height: size },
        current && styles.current,
        pressed && { transform: [{ scale: 0.95 }] },
      ]}
    >
      {uri ? <Image source={{ uri }} style={[StyleSheet.absoluteFill, reviewed && !current && { opacity: 0.4 }]} contentFit="cover" recyclingKey={photo.id} /> : null}
      {inTrash ? (
        <View style={[styles.badge, { backgroundColor: colors.delete }]}>
          <Glyph name="trash" size={14} />
        </View>
      ) : reviewed && !current ? (
        <View style={[styles.badge, { backgroundColor: colors.keep }]}>
          <Glyph name="check" size={14} />
        </View>
      ) : null}
      {current && (
        <View style={styles.nowTag}>
          <Txt weight="heavy" style={styles.nowText}>
            Ahora
          </Txt>
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 10 },
  back: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: BORDER,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 22, letterSpacing: -0.9 },
  hint: { fontSize: 13, color: colors.muted },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  thumb: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#E2DDD2' },
  current: { borderWidth: 4, borderColor: colors.ink },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nowTag: { position: 'absolute', left: 6, bottom: 6, backgroundColor: colors.ink, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  nowText: { color: colors.bg, fontSize: 12 },
});
