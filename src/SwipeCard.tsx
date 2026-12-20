import { Image } from 'expo-image';
import { useEffect, useImperativeHandle, useState, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { resolveUri } from './media';
import { BORDER, colors } from './theme';
import type { Photo, SwipeDirection } from './types';
import { ACTIONS, Glyph, Txt } from './ui';

const DISTANCE = 110; // px que hay que arrastrar
const VELOCITY = 900; // o un gesto rápido

export type SwipeCardHandle = { swipe: (dir: SwipeDirection) => void };

type Props = {
  /** Lo que se ve dentro de la tarjeta (una foto, un correo…). */
  children: ReactNode;
  /** Nombre del último grupo, para la etiqueta de "arriba". */
  upLabel: string | null;
  /** Giro de reposo de la tarjeta, en grados (se alterna de una foto a otra). */
  tilt?: number;
  onSwipe: (dir: SwipeDirection) => void;
  ref?: Ref<SwipeCardHandle>;
};

function usePhotoUri(id: string) {
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    resolveUri(id)
      .then((u) => alive && setUri(u))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id]);
  return { uri, failed };
}

export function PhotoView({ photo }: { photo: Photo }) {
  const { uri, failed } = usePhotoUri(photo.id);
  return (
    <View style={styles.photoBox}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="contain" transition={100} />
      ) : failed ? (
        <Txt style={{ color: colors.bg }}>No se pudo cargar esta foto</Txt>
      ) : (
        <ActivityIndicator color={colors.bg} />
      )}
    </View>
  );
}

export function SwipeCard({ children, upLabel, onSwipe, ref, tilt = 0 }: Props) {
  const { width, height } = useWindowDimensions();
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const gone = useSharedValue(false);
  // Al aparecer, la tarjeta "sale" de la de atrás: viene con el giro contrario y un poco más pequeña.
  const enter = useSharedValue(1);
  useEffect(() => {
    enter.value = withSpring(0, { damping: 16, stiffness: 180 });
  }, [enter]);

  const fling = (dir: SwipeDirection) => {
    'worklet';
    if (gone.value) return;
    if (dir === 'down' || (dir === 'up' && !upLabel)) {
      // Abrir el selector de grupo no descarta la foto: vuelve a su sitio.
      tx.value = withSpring(0);
      ty.value = withSpring(0);
      scheduleOnRN(onSwipe, dir);
      return;
    }
    gone.value = true;
    const done = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(onSwipe, dir);
    };
    if (dir === 'up') {
      ty.value = withTiming(-height * 1.2, { duration: 220 }, done);
    } else {
      const sign = dir === 'right' ? 1 : -1;
      tx.value = withTiming(sign * width * 1.5, { duration: 220 }, done);
    }
  };

  useImperativeHandle(ref, () => ({ swipe: (dir) => fling(dir) }));

  const pan = usePanGesture({
    onUpdate: (e) => {
      'worklet';
      if (gone.value) return;
      tx.value = e.translationX;
      ty.value = e.translationY;
    },
    onDeactivate: (e) => {
      'worklet';
      const ax = Math.abs(e.translationX);
      const ay = Math.abs(e.translationY);
      let dir: SwipeDirection | null = null;
      if (!e.canceled) {
        if (ax >= ay) {
          if (ax > DISTANCE || Math.abs(e.velocityX) > VELOCITY) dir = e.translationX > 0 ? 'right' : 'left';
        } else if (ay > DISTANCE || Math.abs(e.velocityY) > VELOCITY) {
          dir = e.translationY > 0 ? 'down' : 'up';
        }
      }
      if (dir) {
        fling(dir);
      } else {
        tx.value = withSpring(0);
        ty.value = withSpring(0);
      }
    },
  });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { rotate: `${tilt * (1 - 2 * enter.value) + interpolate(tx.value, [-width, width], [-12, 12])}deg` },
      { scale: 1 - enter.value * 0.05 },
    ],
  }));

  const fade = (v: number) => {
    'worklet';
    return interpolate(v, [20, DISTANCE], [0, 1], Extrapolation.CLAMP);
  };
  const vertical = () => {
    'worklet';
    return Math.abs(ty.value) > Math.abs(tx.value);
  };
  const keepStyle = useAnimatedStyle(() => ({ opacity: vertical() ? 0 : fade(tx.value) }));
  const deleteStyle = useAnimatedStyle(() => ({ opacity: vertical() ? 0 : fade(-tx.value) }));
  const groupStyle = useAnimatedStyle(() => ({ opacity: vertical() ? fade(ty.value) : 0 }));
  const upStyle = useAnimatedStyle(() => ({ opacity: vertical() ? fade(-ty.value) : 0 }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.card, cardStyle]}>
        {children}
        <Stamp style={keepStyle} {...ACTIONS.keep} />
        <Stamp style={deleteStyle} {...ACTIONS.delete} />
        <Stamp style={groupStyle} {...ACTIONS.group} label="Elegir grupo" />
        <Stamp style={upStyle} {...(upLabel ? { ...ACTIONS.again, label: upLabel } : { ...ACTIONS.group, label: 'Elegir grupo' })} />
      </Animated.View>
    </GestureDetector>
  );
}

/** Sello que aparece sobre la foto al arrastrar: círculo de color + nombre. */
function Stamp({ style, color, glyph, label }: { style: object; color: string; glyph: (typeof ACTIONS)[keyof typeof ACTIONS]['glyph']; label: string }) {
  return (
    <Animated.View pointerEvents="none" style={[styles.stamp, style]}>
      <View style={[styles.stampDot, { backgroundColor: color }]}>
        <Glyph name={glyph} size={64} />
      </View>
      <View style={styles.stampLabel}>
        <Txt weight="heavy" style={styles.stampText} numberOfLines={1}>
          {label}
        </Txt>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: colors.ink,
    borderWidth: BORDER,
    borderColor: colors.ink,
  },
  photoBox: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink },
  stamp: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  stampDot: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: BORDER,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampLabel: {
    backgroundColor: colors.bg,
    borderWidth: BORDER,
    borderColor: colors.ink,
    borderRadius: 30,
    paddingHorizontal: 18,
    paddingVertical: 8,
    maxWidth: '80%',
  },
  stampText: { fontSize: 22 },
});
