import { StyleSheet, View } from 'react-native';

import { BORDER, colors, tileColor } from './theme';
import type { Mail } from './types';
import { Txt } from './ui';

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

function when(ms: number | null): string {
  if (!ms) return '';
  const d = new Date(ms);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) {
    return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  }
  const sameYear = d.getFullYear() === today.getFullYear();
  return d.toLocaleDateString('es-ES', sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Un correo dentro de la tarjeta: quién, cuándo, asunto y el principio del mensaje. */
export function MailCard({ mail }: { mail: Mail }) {
  const initial = (mail.from.trim()[0] ?? '?').toUpperCase();
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={[styles.avatar, { backgroundColor: tileColor(hash(mail.fromEmail)) }]}>
          <Txt weight="heavy" style={styles.initial}>
            {initial}
          </Txt>
        </View>
        <View style={{ flex: 1 }}>
          <Txt weight="heavy" style={styles.from} numberOfLines={1}>
            {mail.from}
          </Txt>
          <Txt style={styles.email} numberOfLines={1}>
            {mail.fromEmail}
          </Txt>
        </View>
        <Txt weight="bold" style={styles.date}>
          {when(mail.date)}
        </Txt>
      </View>

      {mail.unread && (
        <View style={styles.unread}>
          <Txt weight="heavy" style={styles.unreadText}>
            Sin leer
          </Txt>
        </View>
      )}

      <Txt weight="heavy" style={styles.subject} numberOfLines={4}>
        {mail.subject}
      </Txt>
      <Txt style={styles.snippet} numberOfLines={8}>
        {mail.snippet}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: colors.paper, padding: 22, paddingBottom: 90 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: BORDER,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: 24 },
  from: { fontSize: 19 },
  email: { fontSize: 13, color: colors.muted },
  date: { fontSize: 13, color: colors.muted, alignSelf: 'flex-start', marginTop: 4 },
  unread: {
    alignSelf: 'flex-start',
    backgroundColor: colors.yellow,
    borderWidth: 2,
    borderColor: colors.ink,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 20,
  },
  unreadText: { fontSize: 12 },
  subject: { fontSize: 28, lineHeight: 33, letterSpacing: -0.8, marginTop: 18 },
  snippet: { fontSize: 17, lineHeight: 25, color: '#3A372F', marginTop: 14 },
});
