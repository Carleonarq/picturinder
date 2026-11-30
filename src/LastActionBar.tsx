import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { BORDER, colors } from './theme';
import type { Status } from './types';
import { ACTIONS, Glyph, Txt, type GlyphName } from './ui';

export const UNDO_MS = 5000;

function describe(status: Status): { glyph: GlyphName; text: string; color: string } {
  switch (status.kind) {
    case 'keep':
      return { ...ACTIONS.keep, text: 'Guardada' };
    case 'delete':
      return { ...ACTIONS.delete, text: 'Borrada' };
    case 'group':
      return { ...ACTIONS.group, text: `En «${status.group}»` };
    case 'undo':
      return { glyph: 'undo', color: colors.undo, text: 'Deshecho' };
    case 'applied':
      return { glyph: 'check', color: colors.yellow, text: `${status.count} cambios aplicados` };
  }
}

type Props = {
  status: Status | null;
  /** Si hay algo que se pueda deshacer todavía. */
  canUndo: boolean;
  onUndo: () => void;
};

/** Qué ha pasado con la última foto + DESHACER durante 5 segundos. */
export function LastActionBar({ status, canUndo, onUndo }: Props) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (canUndo) {
      progress.value = 1;
      progress.value = withTiming(0, { duration: UNDO_MS, easing: Easing.linear });
    } else {
      progress.value = 0;
    }
  }, [canUndo, status?.at, progress]);

  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  if (!status) {
    return (
      <View style={styles.bar}>
        <Txt style={{ color: colors.muted, flex: 1, textAlign: 'center' }}>Desliza la foto para decidir</Txt>
      </View>
    );
  }

  const { glyph, text, color } = describe(status);
  return (
    <View style={styles.bar}>
      <View style={[styles.icon, { backgroundColor: color }]}>
        <Glyph name={glyph} size={22} />
      </View>
      <Txt weight="heavy" style={styles.text} numberOfLines={1}>
        {text}
      </Txt>
      {canUndo && (
        <Pressable onPress={onUndo} style={styles.undo} hitSlop={10}>
          <Animated.View style={[styles.undoFill, barStyle]} />
          <View style={styles.undoContent}>
            <Glyph name="undo" size={18} color={colors.bg} />
            <Txt weight="heavy" style={{ color: colors.bg }}>
              Deshacer
            </Txt>
          </View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 64,
    marginHorizontal: 16,
    borderRadius: 32,
    borderWidth: BORDER,
    borderColor: colors.ink,
    backgroundColor: colors.paper,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 8,
    paddingRight: 8,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: BORDER,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, marginHorizontal: 12, fontSize: 18 },
  undo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: colors.ink,
    overflow: 'hidden',
  },
  undoContent: { flexDirection: 'row', alignItems: 'center', gap: 6, zIndex: 1 },
  // La parte que se va vaciando: cuenta atrás de los 5 segundos.
  undoFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#3A3A3A' },
});
