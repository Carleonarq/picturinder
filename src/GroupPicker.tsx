import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { BORDER, colors, fonts, tileColor } from './theme';
import { Glyph, Txt } from './ui';

type Props = {
  visible: boolean;
  /** Grupos usados desde la app (más recientes primero). */
  recentGroups: string[];
  onPick: (group: string) => void;
  onCancel: () => void;
  /** Nombres de los grupos que ya existen (álbumes del móvil o etiquetas de Gmail). */
  loadNames: () => Promise<string[]>;
};

export function GroupPicker({ visible, recentGroups, onPick, onCancel, loadNames }: Props) {
  const [albums, setAlbums] = useState<string[]>([]);
  const [name, setName] = useState('');

  useEffect(() => {
    if (!visible) return;
    setName('');
    loadNames()
      .then(setAlbums)
      .catch(() => setAlbums([]));
  }, [visible, loadNames]);

  const groups = useMemo(() => {
    const recent = new Set(recentGroups);
    return [...recentGroups, ...albums.filter((a) => !recent.has(a))];
  }, [recentGroups, albums]);

  const query = name.trim().toLowerCase();
  const filtered = query ? groups.filter((g) => g.toLowerCase().includes(query)) : groups;
  const exact = groups.find((g) => g.toLowerCase() === query);
  const canCreate = query !== '' && !exact;

  const create = () => {
    const clean = name.trim().replace(/[\\/:*?"<>|]/g, '');
    if (clean) onPick(clean);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onCancel}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={styles.sheet}>
          <View style={styles.titleRow}>
            <Txt weight="heavy" style={styles.title}>
              ¿A qué grupo?
            </Txt>
            <Pressable onPress={onCancel} hitSlop={12} style={styles.close}>
              <Glyph name="x" size={20} />
            </Pressable>
          </View>

          <View style={styles.newRow}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Buscar o crear grupo"
              placeholderTextColor={colors.muted}
              style={styles.input}
              returnKeyType="done"
              onSubmitEditing={() => (exact ? onPick(exact) : create())}
            />
            {canCreate && (
              <Pressable style={styles.createBtn} onPress={create}>
                <Txt weight="heavy" style={{ color: colors.bg }}>
                  Crear
                </Txt>
              </Pressable>
            )}
          </View>

          <FlatList
            data={filtered}
            keyExtractor={(g) => g}
            numColumns={2}
            columnWrapperStyle={{ gap: 10 }}
            contentContainerStyle={{ gap: 10, paddingBottom: 8 }}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            ListEmptyComponent={
              <Txt style={styles.empty}>
                {query ? 'Pulsa «Crear» para hacer este grupo' : 'Aún no hay grupos.\nEscribe un nombre para crear el primero.'}
              </Txt>
            }
            renderItem={({ item, index }) => (
              <Pressable
                style={({ pressed }) => [styles.tile, { backgroundColor: tileColor(index) }, pressed && { transform: [{ scale: 0.96 }] }]}
                onPress={() => onPick(item)}
              >
                <Txt weight="heavy" style={styles.tileText} numberOfLines={2}>
                  {item}
                </Txt>
                <Glyph name={item === recentGroups[0] ? 'up' : 'down'} size={30} />
              </Pressable>
            )}
          />
        </View>
      </KeyboardAvoidingView>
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
    maxHeight: '80%',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 30, letterSpacing: -0.8, flex: 1 },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: BORDER,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  input: {
    flex: 1,
    backgroundColor: colors.paper,
    color: colors.ink,
    borderRadius: 28,
    borderWidth: BORDER,
    borderColor: colors.ink,
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontSize: 17,
    fontFamily: fonts.body,
  },
  createBtn: { backgroundColor: colors.ink, borderRadius: 28, paddingHorizontal: 20, justifyContent: 'center' },
  list: { flexGrow: 0 },
  empty: { color: colors.muted, paddingVertical: 24, textAlign: 'center', lineHeight: 22 },
  tile: {
    flex: 1,
    maxWidth: '49%',
    aspectRatio: 1.25,
    borderRadius: 22,
    padding: 14,
    justifyContent: 'space-between',
  },
  tileText: { fontSize: 19, letterSpacing: -0.3 },
});
