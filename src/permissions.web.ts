// Solo para la vista previa en el navegador.
import { useState } from 'react';

type Perm = { granted: boolean; canAskAgain: boolean };
export function usePhotoPermission(): [Perm, () => Promise<Perm>] {
  const startGranted = typeof location !== 'undefined' && location.hash === '#app';
  const [perm, setPerm] = useState<Perm>({ granted: startGranted, canAskAgain: true });
  return [perm, async () => {
    const next = { granted: true, canAskAgain: true };
    setPerm(next);
    return next;
  }];
}
