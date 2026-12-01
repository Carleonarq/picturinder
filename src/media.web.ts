// Solo para la vista previa en el navegador: fotos de ejemplo, nada se borra de verdad.
import type { AlbumRef, Photo, QueuedOp } from './types';

const DEMO = [
  require('../demo/demo1.jpg'),
  require('../demo/demo2.jpg'),
  require('../demo/demo3.jpg'),
  require('../demo/demo4.jpg'),
  require('../demo/demo5.jpg'),
  require('../demo/demo6.jpg'),
  require('../demo/demo7.jpg'),
];

export class PhotoPager {
  exhausted = false;
  constructor(
    private albumId: string | null = null,
    private from?: Photo,
  ) {}
  async next(_size: number): Promise<Photo[]> {
    this.exhausted = true;
    const all = demoPhotos(this.albumId);
    const start = this.from ? all.findIndex((p) => p.id === this.from!.id) + 1 : 0;
    return all.slice(start);
  }
}

export async function resolveUri(id: string): Promise<string> {
  const src = DEMO[Number(id)];
  return typeof src === 'string' ? src : src.uri ?? src.default ?? String(src);
}

export async function listAlbumTitles(): Promise<string[]> {
  return ['Viajes', 'Familia', 'Comida', 'Capturas', 'Trabajo'];
}

export async function applyOps(_ops: QueuedOp[]): Promise<QueuedOp[]> {
  return [];
}

export async function listAlbums(): Promise<(AlbumRef & { count: number })[]> {
  return [
    { id: '1', title: 'Cámara', count: 2755 },
    { id: '2', title: 'Capturas de pantalla', count: 6120 },
    { id: '3', title: 'WhatsApp Images', count: 1210 },
    { id: '4', title: 'Viajes', count: 86 },
  ];
}

function demoPhotos(albumId: string | null): Photo[] {
  const all = DEMO.map((_, i) => ({ id: String(i), creationTime: DEMO.length - i }));
  return albumId ? all.filter((_, i) => i % 2 === Number(albumId) % 2) : all;
}

export async function listAlbumPhotos(albumId: string | null): Promise<Photo[]> {
  return demoPhotos(albumId);
}
