import { usePermissions } from 'expo-media-library';

/** Permiso para leer y modificar las fotos de la galería. */
export function usePhotoPermission() {
  return usePermissions({ granularPermissions: ['photo'] });
}
