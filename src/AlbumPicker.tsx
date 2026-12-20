import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { BORDER, colors, tileColor } from './theme';
import type { AlbumInfo, AlbumRef } from './types';
import { Glyph, Pill, Txt } from './ui';

type Item = { album: AlbumRef | null; title: string; count?: number };

type Props = {
  /** Título grande (modo) y pregunta de debajo. */
  title: string;
  subtitle: string;
  /** Carpetas o etiquetas disponibles. */
  load: () => Promise<AlbumInfo[]>;
  /** La opción "por defecto" (null): Todas las fotos / Recibidos. */
  defaultTitle: string;
  defaultCount?: () => Promise<number>;
  /** Volver a elegir entre Fotos y Correo. */
  onBack: () => void;
  /** Algo más bajo el título (p. ej. la cuenta de Gmail). */
  extra?: ReactNode;
  noun: { one: string; many: string };
  current: AlbumRef | null;
  onPick: (album: AlbumRef | null) => void;
  /** Fotos esperando en la papelera (se puede vaciar también desde aquí). */
  trashCount: number;
  onTrash: () => void;
};

/** Elegir qué carpeta (fotos) o bandeja/etiqueta (correo) ordenar. */
export function AlbumHome({ title, subtitle, load: loadAlbums, defaultTitle, defaultCount, onBack, extra, noun, current, onPick, trashCount, onTrash }: Props) {
  const [albums, setAlbums] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [allCount, setAllCount] = useState<number | undefined>(undefined);

  const load = useCallback(() => {
    setAlbums(null);
    setError(null);
    defaultCount?.().then(setAllCount).catch(() => {});
    loadAlbums()
      .then((list) => setAlbums(list.map((a) => ({ album: { id: a.id, title: a.title }, title: a.title, count: a.count }))))
      .catch((e) => {
        setError(String((e as Error)?.message ?? e));
        setAlbums([]);
      });
  }, [loadAlbums, defaultCount]);

  useEffect(load, [load]);

  const items: Item[] = [{ album: null, title: defaultTitle, count: allCount }, ...(albums ?? [])];

  return (
    <FlatList
      data={items}
      keyExtractor={(it) => it.album?.id ?? 'all'}
      numColumns={2}
      columnWrapperStyle={{ gap: 10 }}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.head}>
          <Pressable onPress={onBack} hitSlop={10} style={styles.back} accessibilityLabel="Volver">
            <Glyph name="left" size={20} />
            <Txt weight="heavy" style={{ fontSize: 15 }}>
              Zasca
            </Txt>
          </Pressable>
          <Txt weight="heavy" style={styles.title}>
            {title}
          </Txt>
          <Txt style={styles.subtitle}>{subtitle}</Txt>
          {extra}
          {trashCount > 0 && (
            <Pressable onPress={onTrash} style={styles.trash}>
              <Glyph name="trash" size={20} />
              <Txt weight="heavy" style={{ flex: 1 }}>
                {trashCount === 1 ? `1 ${noun.one} en la papelera` : `${trashCount} ${noun.many} en la papelera`}
              </Txt>
            </Pressable>
          )}
        </View>
      }
      ListFooterComponent={
        albums === null ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.ink} />
            <Txt style={{ color: colors.muted }}>Buscando…</Txt>
          </View>
        ) : error ? (
          <View style={styles.loading}>
            <Txt style={{ color: colors.muted, textAlign: 'center' }}>No se pudo leer la lista: {error}</Txt>
            <Pill label="Reintentar" glyph="reset" onPress={load} />
          </View>
        ) : undefined
      }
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
                {item.count !== undefined ? item.count.toLocaleString('es-ES') : ''}
              </Txt>
              {selected ? <Txt weight="heavy" style={styles.last}>Última</Txt> : <Glyph name="right" size={22} />}
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 40, gap: 10 },
  head: { marginBottom: 12 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginBottom: 6 },
  title: { fontSize: 54, letterSpacing: -2.5, lineHeight: 58, marginTop: 8 },
  subtitle: { fontSize: 18, color: colors.muted, marginTop: 4, marginBottom: 14 },
  trash: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.delete,
    borderWidth: BORDER,
    borderColor: colors.ink,
    borderRadius: 26,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 14,
  },
  loading: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  tile: {
    flex: 1,
    maxWidth: '49%',
    aspectRatio: 1.2,
    borderRadius: 22,
    padding: 14,
    justifyContent: 'space-between',
  },
  selected: { borderWidth: BORDER, borderColor: colors.ink },
  tileText: { fontSize: 19, letterSpacing: -0.3 },
  tileFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontSize: 14 },
  last: { fontSize: 12, backgroundColor: colors.ink, color: colors.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
});
