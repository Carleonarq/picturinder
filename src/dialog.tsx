import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { BORDER, colors } from './theme';
import { Glyph, Txt, type GlyphName } from './ui';

export type DialogButton = {
  label: string;
  /** primary: botón de color; cancel: solo texto. */
  kind?: 'primary' | 'secondary' | 'cancel';
  color?: string;
  glyph?: GlyphName;
  onPress?: () => void;
};

export type Dialog = {
  title: string;
  message?: string;
  /** Círculo de color con glifo encima del título. */
  glyph?: GlyphName;
  color?: string;
  buttons?: DialogButton[];
};

let show: ((d: Dialog | null) => void) | null = null;

/** Muestra un aviso con el estilo de la app (en lugar de la ventana gris del sistema). */
export function showDialog(d: Dialog) {
  show?.(d);
}

/** Va una sola vez en la raíz de la app. */
export function DialogHost() {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  useEffect(() => {
    show = setDialog;
    return () => {
      show = null;
    };
  }, []);

  const close = () => setDialog(null);
  const buttons = dialog?.buttons?.length ? dialog.buttons : [{ label: 'Vale', kind: 'primary' as const }];

  return (
    <Modal visible={dialog !== null} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        {dialog && (
          <View style={styles.card}>
            {dialog.glyph && (
              <View style={[styles.dot, { backgroundColor: dialog.color ?? colors.yellow }]}>
                <Glyph name={dialog.glyph} size={34} />
              </View>
            )}
            <Txt weight="heavy" style={styles.title}>
              {dialog.title}
            </Txt>
            {dialog.message ? <Txt style={styles.message}>{dialog.message}</Txt> : null}
            <View style={styles.buttons}>
              {buttons.map((b) => (
                <Pressable
                  key={b.label}
                  onPress={() => {
                    close();
                    b.onPress?.();
                  }}
                  style={({ pressed }) => [
                    b.kind === 'cancel' ? styles.cancel : styles.button,
                    b.kind === 'primary' && { backgroundColor: b.color ?? colors.ink },
                    b.kind === 'secondary' && { backgroundColor: b.color ?? colors.paper },
                    pressed && { transform: [{ scale: 0.97 }] },
                  ]}
                >
                  {b.glyph && <Glyph name={b.glyph} size={20} color={b.kind === 'primary' && !b.color ? colors.bg : colors.ink} />}
                  <Txt
                    weight="heavy"
                    style={[styles.buttonText, b.kind === 'primary' && !b.color && { color: colors.bg }, b.kind === 'cancel' && { color: colors.muted }]}
                  >
                    {b.label}
                  </Txt>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(17,17,17,0.55)', justifyContent: 'center', padding: 24 },
  card: {
    backgroundColor: colors.bg,
    borderRadius: 32,
    borderWidth: BORDER,
    borderColor: colors.ink,
    padding: 24,
    alignItems: 'center',
  },
  dot: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: BORDER,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 26, letterSpacing: -0.8, textAlign: 'center' },
  message: { fontSize: 16, lineHeight: 22, color: colors.muted, textAlign: 'center', marginTop: 8 },
  buttons: { alignSelf: 'stretch', gap: 10, marginTop: 22 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 30,
    borderWidth: BORDER,
    borderColor: colors.ink,
    paddingVertical: 14,
  },
  cancel: { alignItems: 'center', paddingVertical: 10 },
  buttonText: { fontSize: 17 },
});
