export type Photo = {
  id: string;
  creationTime: number | null;
};

export type SwipeDirection = 'left' | 'right' | 'up' | 'down';

/** Lo que el usuario ha hecho con una foto. */
export type Action =
  | { kind: 'keep'; photo: Photo; at: number }
  | { kind: 'delete'; photo: Photo; at: number }
  | {
      kind: 'group';
      photo: Photo;
      group: string;
      /** Último grupo antes de esta acción, para restaurarlo al deshacer. */
      previousGroup: string | null;
      at: number;
    };

/** Lo que se muestra en el indicador de la última foto. */
export type Status = Action | { kind: 'undo'; at: number } | { kind: 'applied'; count: number; at: number };

/** Operación sobre la galería pendiente de aplicar (se aplican en lotes). */
export type QueuedOp = { kind: 'delete'; id: string } | { kind: 'group'; id: string; group: string };

/** Álbum que se está revisando (null = todas las fotos). */
export type AlbumRef = { id: string; title: string };
