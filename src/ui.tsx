import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { BORDER, colors, fonts } from './theme';

export type GlyphName = 'x' | 'check' | 'down' | 'up' | 'left' | 'right' | 'undo' | 'reset' | 'smile' | 'star' | 'folder' | 'trash' | 'grid' | 'photo' | 'mail';

/** Glifos negros y gruesos, dibujados sobre una cuadrícula de 48. */
const paths: Record<Exclude<GlyphName, 'smile'>, string> = {
  x: 'M11 11 L37 37 M37 11 L11 37',
  check: 'M8 25 L19 36 L40 12',
  down: 'M24 5 V39 M9 25 Q22 27 24 42 M39 25 Q26 27 24 42',
  up: 'M24 43 V9 M9 23 Q22 21 24 6 M39 23 Q26 21 24 6',
  right: 'M5 24 H39 M25 9 Q27 22 42 24 M25 39 Q27 26 42 24',
  left: 'M43 24 H9 M23 9 Q21 22 6 24 M23 39 Q21 26 6 24',
  undo: 'M12 18 H30 A10 10 0 0 1 30 38 H16 M19 9 L10 18 L19 27',
  reset: 'M38 24 A14 14 0 1 1 33 13 M34 4 V14 H24',
  star: 'M24 4 V44 M6.7 14 L41.3 34 M6.7 34 L41.3 14',
  folder: 'M6 12 H19 L23 17 H42 V38 H6 Z',
  photo: 'M5 10 H43 V38 H5 Z M5 31 L17 21 L27 29 L33 24 L43 31 M33 14 V20',
  mail: 'M5 11 H43 V37 H5 Z M5 11 L24 27 L43 11',
  grid: 'M8 8 H21 V21 H8 Z M27 8 H40 V21 H27 Z M8 27 H21 V40 H8 Z M27 27 H40 V40 H27 Z',
  trash: 'M8 13 H40 M18 13 V7 H30 V13 M12 13 L14.5 42 H33.5 L36 13 M20 20 V35 M28 20 V35',
};

export function Glyph({ name, size = 28, color = colors.ink }: { name: GlyphName; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      {name === 'smile' ? (
        <>
          <Circle cx={24} cy={24} r={19} stroke={color} strokeWidth={6} />
          <Circle cx={18} cy={19} r={3.2} fill={color} />
          <Circle cx={30} cy={19} r={3.2} fill={color} />
          <Path d="M15 27 Q24 37 33 27" stroke={color} strokeWidth={6} />
        </>
      ) : (
        <Path d={paths[name]} stroke={color} strokeWidth={7} strokeLinejoin="miter" />
      )}
    </Svg>
  );
}

type TxtProps = { children: ReactNode; style?: StyleProp<TextStyle>; weight?: keyof typeof fonts; numberOfLines?: number };
export function Txt({ children, style, weight = 'body', numberOfLines }: TxtProps) {
  return (
    <Text numberOfLines={numberOfLines} style={[{ color: colors.ink, fontFamily: fonts[weight], fontSize: 16 }, style]}>
      {children}
    </Text>
  );
}

/** Círculo de color con un glifo negro (botones y estados). */
export function Dot({
  glyph,
  color,
  size = 64,
  onPress,
  disabled,
  style,
}: {
  glyph: GlyphName;
  color: string;
  size?: number;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      style={({ pressed }) => [
        styles.dot,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
        pressed && { transform: [{ scale: 0.92 }] },
        disabled && { opacity: 0.35 },
        style,
      ]}
    >
      <Glyph name={glyph} size={size * 0.46} />
    </Pressable>
  );
}

/** Botón píldora negro. */
export function Pill({ label, onPress, glyph, style }: { label: string; onPress: () => void; glyph?: GlyphName; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.pill, pressed && { opacity: 0.8 }, style]}>
      {glyph && <Glyph name={glyph} size={20} color={colors.bg} />}
      <Txt weight="heavy" style={{ color: colors.bg, fontSize: 17 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dot: { alignItems: 'center', justifyContent: 'center', borderWidth: BORDER, borderColor: colors.ink },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.ink,
    borderRadius: 40,
    paddingHorizontal: 26,
    paddingVertical: 16,
  },
});

/** Cada acción tiene su color, su glifo y su nombre, iguales en toda la app. */
export const ACTIONS = {
  keep: { color: colors.keep, glyph: 'right', label: 'Guardar' },
  delete: { color: colors.delete, glyph: 'left', label: 'Borrar' },
  group: { color: colors.group, glyph: 'down', label: 'Grupo' },
  again: { color: colors.again, glyph: 'up', label: 'Último grupo' },
} as const satisfies Record<string, { color: string; glyph: GlyphName; label: string }>;
