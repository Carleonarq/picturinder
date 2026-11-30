import { usePermissions } from 'expo-media-library';
import { useEffect } from 'react';
import { AppState } from 'react-native';

/** Permiso para leer y modificar las fotos de la galería. */
export function usePhotoPermission() {
  const [permission, request, get] = usePermissions({ granularPermissions: ['photo'] });

  // Al volver a la app (por ejemplo, desde los ajustes del móvil), se comprueba otra vez.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') get().catch(() => {});
    });
    return () => sub.remove();
  }, [get]);

  return [permission, request] as const;
}
