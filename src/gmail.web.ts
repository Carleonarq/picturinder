// Solo para la vista previa en el navegador: correos de ejemplo, no se conecta a Gmail.
import type { AlbumInfo, DeckSource, Mail, Pager, QueuedOp } from './types';

export type GmailAccount = { email: string; name: string | null; photo: string | null };
export const DEFAULT_MAILBOX = 'INBOX';

let account: GmailAccount | null = null;
export async function restoreSession() {
  return account;
}
export async function signIn() {
  account = { email: 'carlos@ejemplo.com', name: 'Carlos', photo: null };
  return account;
}
export async function signOut() {
  account = null;
}

const DAY = 86_400_000;
const now = Date.now();
const SAMPLE: Omit<Mail, 'id'>[] = [
  { from: 'Zalando', fromEmail: 'news@zalando.es', subject: '🔥 Rebajas: hasta -70% solo este fin de semana', snippet: 'Descubre las mejores ofertas de la temporada en moda, calzado y accesorios. Envío gratis a partir de 24,90 €…', date: now - 2 * 3600_000, unread: true },
  { from: 'Ana García', fromEmail: 'ana@ejemplo.com', subject: 'Fotos de la cena del sábado', snippet: '¡Hola! Te paso las fotos de la cena, ha quedado genial la del postre. ¿Repetimos en enero?', date: now - DAY, unread: false },
  { from: 'LinkedIn', fromEmail: 'notifications@linkedin.com', subject: '5 personas han visto tu perfil', snippet: 'Descubre quién ha visto tu perfil esta semana y conecta con nuevas oportunidades profesionales.', date: now - 2 * DAY, unread: true },
  { from: 'Amazon.es', fromEmail: 'pedidos@amazon.es', subject: 'Tu pedido ha sido enviado', snippet: 'Tu pedido nº 405-1234567 está en camino y llegará el martes. Puedes seguir el envío desde Mis pedidos.', date: now - 3 * DAY, unread: false },
  { from: 'Banco', fromEmail: 'avisos@banco.es', subject: 'Extracto mensual disponible', snippet: 'Ya puedes consultar el extracto de tu cuenta correspondiente al mes de noviembre en la banca online.', date: now - 5 * DAY, unread: false },
  { from: 'Spotify', fromEmail: 'no-reply@spotify.com', subject: 'Tu resumen del año ya está aquí', snippet: 'Descubre las canciones y artistas que más has escuchado este año. ¡Compártelo con tus amigos!', date: now - 7 * DAY, unread: true },
];

class DemoPager implements Pager<Mail> {
  exhausted = false;
  constructor(private label: string) {}
  async next() {
    this.exhausted = true;
    return SAMPLE.map((m, i) => ({ ...m, id: `${this.label}-${i}` }));
  }
}

export async function listMailboxes(): Promise<AlbumInfo[]> {
  return [
    { id: 'CATEGORY_PROMOTIONS', title: 'Promociones', count: 3412 },
    { id: 'CATEGORY_SOCIAL', title: 'Social', count: 845 },
    { id: 'CATEGORY_UPDATES', title: 'Notificaciones', count: 1290 },
    { id: 'Label_1', title: 'Facturas', count: 64 },
    { id: 'Label_2', title: 'Viajes', count: 31 },
  ];
}
export async function inboxCount() {
  return 5120;
}
export async function listLabelNames() {
  return ['Facturas', 'Viajes', 'Trabajo'];
}

export const mailSource: DeckSource<Mail> = {
  ns: 'zasca.mail',
  createPager: (album) => new DemoPager(album ?? DEFAULT_MAILBOX),
  apply: async (_ops: QueuedOp[]) => [],
  noun: { one: 'correo', many: 'correos' },
};
