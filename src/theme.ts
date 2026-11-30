/** Colores planos y saturados + negro para glifos y textos. */
export const colors = {
  bg: '#F3EFE6',
  paper: '#FFFFFF',
  ink: '#111111',
  muted: '#6B665C',
  yellow: '#FFE14D',
  // Una acción = un color
  keep: '#D7F75B',
  delete: '#F2592A',
  group: '#2F7FE0',
  again: '#C9C2FF',
  undo: '#FF8FC8',
};

/** Colores para las fichas de los grupos, en orden (dos vecinas nunca coinciden). */
const tiles = ['#FFE14D', '#C9C2FF', '#F27B4C', '#A8C6EA', '#F3C6DE', '#6DAE92', '#D7F75B', '#C49A86'];
export function tileColor(index: number) {
  return tiles[index % tiles.length];
}

export const fonts = {
  heavy: 'InterTight_800ExtraBold',
  bold: 'InterTight_700Bold',
  body: 'InterTight_600SemiBold',
};

export const BORDER = 3;
