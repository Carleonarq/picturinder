import { applyOps, PhotoPager, resolveUri } from './media';
import type { DeckSource, Photo } from './types';

/** Modo Fotos: las tarjetas salen de la galería del móvil. */
export const photoSource: DeckSource<Photo> = {
  // Mismo prefijo que tenía Picturinder: se conserva lo ya revisado, la papelera y los grupos.
  ns: 'picturinder',
  createPager: (album, from) => new PhotoPager(album, from),
  apply: applyOps,
  prefetch: (p) => {
    resolveUri(p.id).catch(() => {});
  },
  noun: { one: 'foto', many: 'fotos' },
};
