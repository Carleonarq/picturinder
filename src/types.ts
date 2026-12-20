/** Cualquier cosa que se pueda deslizar: una foto, un correo… */
export type Item = { id: string };

export type Photo = Item & {
  creationTime: number | null;
};

export type Mail = Item & {
  /** Nombre del remitente (o su email si no tiene nombre). */
  from: string;
  fromEmail: string;
  subject: string;
  snippet: string;
  /** Milisegundos. */
  date: number | null;
  unread: boolean;
};

export type SwipeDirection = 'left' | 'right' | 'up' | 'down';

/** Lo que el usuario ha hecho con una tarjeta. */
export type Action<T extends Item = Item> =
  | { kind: 'keep'; item: T; at: number }
  | { kind: 'delete'; item: T; at: number }
  | {
      kind: 'group';
      item: T;
      group: string;
      /** Último grupo antes de esta acción, para restaurarlo al deshacer. */
      previousGroup: string | null;
      at: number;
    };

/** Lo que se muestra en el indicador de la última tarjeta. */
export type Status = Action | { kind: 'undo'; at: number };

/** Operación pendiente de aplicar (en la galería o en Gmail). */
export type QueuedOp = { kind: 'delete'; id: string } | { kind: 'group'; id: string; group: string };

/** Carpeta / etiqueta que se está revisando (null = la de por defecto). */
export type AlbumRef = { id: string; title: string };

/** Una carpeta o etiqueta con su número de elementos, para la pantalla de elegir. */
export type AlbumInfo = AlbumRef & { count?: number };

/** De dónde salen las tarjetas, por páginas. */
export interface Pager<T extends Item> {
  exhausted: boolean;
  next(size: number): Promise<T[]>;
}

/** Todo lo que cambia entre fotos y correos; el resto (gestos, deshacer, papelera) es común. */
export type DeckSource<T extends Item> = {
  /** Prefijo para guardar el estado (revisadas, papelera, grupos…). */
  ns: string;
  createPager(album: string | null, from?: T): Pager<T>;
  /** Aplica las operaciones; devuelve las que fallaron. */
  apply(ops: QueuedOp[]): Promise<QueuedOp[]>;
  /** Precargar lo necesario para mostrar la tarjeta al instante. */
  prefetch?(item: T): void;
  /** Textos: "foto"/"fotos", "correo"/"correos". */
  noun: { one: string; many: string };
};
