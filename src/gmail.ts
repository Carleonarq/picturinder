import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';

import type { AlbumInfo, DeckSource, Mail, Pager, QueuedOp } from './types';

/**
 * Modo Correo: Gmail, directamente desde el móvil (sin ningún servidor intermedio).
 * Permiso "gmail.modify": leer, etiquetar y mover a la papelera. NUNCA borra para
 * siempre: lo que se elimina va a la Papelera de Gmail (30 días para recuperarlo).
 */
const SCOPE = 'https://www.googleapis.com/auth/gmail.modify';
const API = 'https://gmail.googleapis.com/gmail/v1/users/me';

let configured = false;
function configure() {
  if (configured) return;
  GoogleSignin.configure({ scopes: [SCOPE] });
  configured = true;
}

export type GmailAccount = { email: string; name: string | null; photo: string | null };

/** Sesión ya iniciada antes (sin mostrar nada), o null. */
export async function restoreSession(): Promise<GmailAccount | null> {
  configure();
  if (!GoogleSignin.hasPreviousSignIn()) return null;
  const res = await GoogleSignin.signInSilently().catch(() => null);
  if (!res || res.type !== 'success') return null;
  if (!res.data.scopes?.includes(SCOPE)) return null;
  const u = res.data.user;
  return { email: u.email, name: u.name, photo: u.photo };
}

/** Pide iniciar sesión con Google y el permiso de Gmail. null si el usuario cancela. */
export async function signIn(): Promise<GmailAccount | null> {
  configure();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const res = await GoogleSignin.signIn();
    if (res.type !== 'success') return null;
    if (!res.data.scopes?.includes(SCOPE)) {
      const more = await GoogleSignin.addScopes({ scopes: [SCOPE] });
      if (!more || more.type !== 'success') return null;
    }
    const u = res.data.user;
    return { email: u.email, name: u.name, photo: u.photo };
  } catch (e) {
    if (isErrorWithCode(e) && e.code === statusCodes.SIGN_IN_CANCELLED) return null;
    throw new Error(signInErrorText(e));
  }
}

export async function signOut() {
  configure();
  await GoogleSignin.signOut().catch(() => {});
}

function signInErrorText(e: unknown): string {
  const code = isErrorWithCode(e) ? String(e.code) : '';
  // DEVELOPER_ERROR (10): falta configurar el cliente Android en Google Cloud (paquete + SHA-1).
  if (code === '10' || /DEVELOPER_ERROR/i.test(String((e as Error)?.message))) {
    return 'Google no reconoce esta app (DEVELOPER_ERROR). Falta configurar el cliente Android en Google Cloud con el paquete com.picturinder.app y la huella SHA-1.';
  }
  return (e as Error)?.message ?? String(e);
}

// ---------- Llamadas a la API ----------

async function token(): Promise<string> {
  configure();
  return (await GoogleSignin.getTokens()).accessToken;
}

async function api<R>(path: string, init?: RequestInit, retry = true): Promise<R> {
  const t = await token();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (res.status === 401 && retry) {
    // Token caducado: se descarta y se pide otro una vez.
    await GoogleSignin.clearCachedAccessToken(t).catch(() => {});
    return api<R>(path, init, false);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Gmail ${res.status}: ${body.slice(0, 200)}`);
  }
  return (res.status === 204 ? undefined : await res.json()) as R;
}

/** Hace `fn` sobre cada elemento, como mucho `n` a la vez. */
async function mapLimit<T, R>(items: T[], n: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}

// ---------- Etiquetas (las "carpetas" del correo) ----------

type Label = { id: string; name: string; type: 'system' | 'user'; messagesTotal?: number };

/** Bandejas de sistema que tiene sentido ordenar, con su nombre en español. */
const SYSTEM: Record<string, string> = {
  INBOX: 'Recibidos',
  CATEGORY_PROMOTIONS: 'Promociones',
  CATEGORY_SOCIAL: 'Social',
  CATEGORY_UPDATES: 'Notificaciones',
  CATEGORY_FORUMS: 'Foros',
  STARRED: 'Destacados',
  SENT: 'Enviados',
};

/** Bandeja por defecto cuando no se ha elegido ninguna. */
export const DEFAULT_MAILBOX = 'INBOX';

let labelCache: Label[] | null = null;
async function labels(force = false): Promise<Label[]> {
  if (!labelCache || force) labelCache = (await api<{ labels: Label[] }>('/labels')).labels ?? [];
  return labelCache;
}

/** Bandejas y etiquetas con su número de correos (para la pantalla de elegir). */
export async function listMailboxes(): Promise<AlbumInfo[]> {
  const all = await labels(true);
  const wanted = all.filter((l) => (l.type === 'system' ? l.id in SYSTEM && l.id !== DEFAULT_MAILBOX : true));
  const withCount = await mapLimit(wanted, 6, async (l) => {
    const full = await api<Label>(`/labels/${encodeURIComponent(l.id)}`).catch(() => l);
    return { id: l.id, title: SYSTEM[l.id] ?? l.name, count: full.messagesTotal ?? 0, system: l.type === 'system' };
  });
  return withCount
    .filter((l) => l.count > 0)
    .sort((a, b) => Number(b.system) - Number(a.system) || b.count - a.count)
    .map(({ id, title, count }) => ({ id, title, count }));
}

/** Número de correos en Recibidos. */
export async function inboxCount(): Promise<number> {
  return (await api<Label>(`/labels/${DEFAULT_MAILBOX}`)).messagesTotal ?? 0;
}

/** Nombres de las etiquetas propias (los "grupos" del correo). */
export async function listLabelNames(): Promise<string[]> {
  return (await labels())
    .filter((l) => l.type === 'user')
    .map((l) => l.name)
    .sort((a, b) => a.localeCompare(b));
}

async function labelIdFor(name: string): Promise<string> {
  const found = (await labels()).find((l) => l.type === 'user' && l.name.toLowerCase() === name.toLowerCase());
  if (found) return found.id;
  const created = await api<Label>('/labels', {
    method: 'POST',
    body: JSON.stringify({ name, labelListVisibility: 'labelShow', messageListVisibility: 'show' }),
  });
  labelCache = null;
  return created.id;
}

// ---------- Correos ----------

type MsgMeta = {
  id: string;
  snippet?: string;
  internalDate?: string;
  labelIds?: string[];
  payload?: { headers?: { name: string; value: string }[] };
};

function parseFrom(raw: string): { name: string; email: string } {
  const m = raw.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1].trim() || m[2], email: m[2] };
  return { name: raw.trim(), email: raw.trim() };
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function toMail(m: MsgMeta): Mail {
  const h = (n: string) => m.payload?.headers?.find((x) => x.name.toLowerCase() === n)?.value ?? '';
  const from = parseFrom(h('from'));
  return {
    id: m.id,
    from: from.name,
    fromEmail: from.email,
    subject: h('subject') || '(sin asunto)',
    snippet: decodeEntities(m.snippet ?? ''),
    date: m.internalDate ? Number(m.internalDate) : null,
    unread: m.labelIds?.includes('UNREAD') ?? false,
  };
}

/** Correos de una bandeja, del más reciente al más antiguo, por páginas. */
class MailPager implements Pager<Mail> {
  exhausted = false;
  private pageToken: string | undefined;
  constructor(private label: string) {}

  async next(size: number): Promise<Mail[]> {
    if (this.exhausted) return [];
    const q = new URLSearchParams({ labelIds: this.label, maxResults: String(Math.min(size, 100)) });
    if (this.pageToken) q.set('pageToken', this.pageToken);
    const list = await api<{ messages?: { id: string }[]; nextPageToken?: string }>(`/messages?${q}`);
    this.pageToken = list.nextPageToken;
    if (!this.pageToken) this.exhausted = true;
    const ids = (list.messages ?? []).map((m) => m.id);
    const metas = await mapLimit(ids, 8, (id) =>
      api<MsgMeta>(`/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`).catch(() => null),
    );
    return metas.filter((m): m is MsgMeta => m !== null).map(toMail);
  }
}

/**
 * Aplica los cambios en Gmail.
 * - delete: a la Papelera de Gmail (se puede recuperar 30 días).
 * - group: se le pone la etiqueta (se crea si no existe).
 */
async function applyMailOps(ops: QueuedOp[]): Promise<QueuedOp[]> {
  const failed: QueuedOp[] = [];

  const deletes = ops.filter((op) => op.kind === 'delete');
  await mapLimit(deletes, 6, async (op) => {
    await api(`/messages/${op.id}/trash`, { method: 'POST' }).catch(() => failed.push(op));
  });

  const byGroup = new Map<string, QueuedOp[]>();
  for (const op of ops) if (op.kind === 'group') byGroup.set(op.group, [...(byGroup.get(op.group) ?? []), op]);
  for (const [name, groupOps] of byGroup) {
    try {
      const labelId = await labelIdFor(name);
      await api('/messages/batchModify', {
        method: 'POST',
        body: JSON.stringify({ ids: groupOps.map((o) => o.id), addLabelIds: [labelId] }),
      });
    } catch {
      failed.push(...groupOps);
    }
  }
  return failed;
}

export const mailSource: DeckSource<Mail> = {
  ns: 'zasca.mail',
  createPager: (album) => new MailPager(album ?? DEFAULT_MAILBOX),
  apply: applyMailOps,
  noun: { one: 'correo', many: 'correos' },
};
