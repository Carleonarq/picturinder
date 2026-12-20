# Zasca (antes Picturinder)

Ordena tus **fotos** y tu **correo de Gmail** con un gesto: una tarjeta cada vez y ¡zasca!, decidido.

> El identificador interno sigue siendo `com.picturinder.app` (y el proyecto de Expo `picturinder`) para que se instale encima de la versión anterior sin perder nada.

| Gesto | Qué hace |
|---|---|
| → Derecha | **Guardar**: la foto se queda y pasa a la siguiente |
| ← Izquierda | **Borrar** la foto |
| ↓ Abajo | Abre la lista de **grupos** (álbumes): elige uno o crea uno nuevo |
| ↑ Arriba | Guarda la foto en el **último grupo usado** |

- Abajo aparece un **icono con lo que ha pasado con la última foto** y un botón **DESHACER** durante 5 segundos.
- Los botones de abajo (✕ 📁 ⬆ ♥) hacen lo mismo que los gestos.
- Las fotos ya revisadas no vuelven a aparecer. Con ↺ (arriba a la derecha) empiezas de nuevo.

## Sobre el borrado y los grupos

Android (11 o posterior) e iOS **piden confirmación al usuario** cada vez que una app borra o mueve fotos.
Para que no salga un aviso por cada foto, PICTURINDER las agrupa y aplica los cambios **cada 10 fotos**
(o al terminar, o al pulsar el botón «Aplicar N» de arriba). El sistema muestra entonces **un único aviso** para todo el lote.

- En iPhone, las fotos borradas van a «Eliminado recientemente» (30 días para recuperarlas).
- En Android, un grupo es una carpeta/álbum: la foto se **mueve** a esa carpeta.
- En iPhone, un grupo es un álbum de Fotos: la foto se añade al álbum sin duplicarse.

Para cambiar el tamaño del lote, edita `APPLY_EVERY` en `src/usePicturinder.ts` (con `1` se aplica foto a foto).

## Probarla en tu móvil

La app usa módulos nativos (acceso completo a la galería), así que **no funciona dentro de Expo Go**: hay que compilarla.
La forma más sencilla, sin instalar Android Studio ni Xcode, es con EAS (servicio en la nube de Expo, cuenta gratuita):

```bash
npm install
npx eas-cli@latest login
npx eas-cli@latest build --profile preview --platform android
```

Al terminar te da un enlace/QR para descargar el **APK** e instalarlo en el Android.

Para **iPhone** necesitas una cuenta de Apple Developer (99 $/año):

```bash
npx eas-cli@latest build --profile preview --platform ios
```

(registra tu iPhone cuando te lo pida y se instala desde el enlace). Para publicar en las tiendas: perfil `production` y `npx eas-cli@latest submit`.

Para desarrollar con recarga en vivo: `npx eas-cli@latest build --profile development --platform android`, instala esa app y ejecuta `npx expo start`.

## Ver el diseño en el ordenador

```bash
npx expo start --web
```

Abre una vista previa en el navegador con fotos de ejemplo (carpeta `demo/`). Ahí no se toca ninguna foto real
y la app del móvil no incluye esas fotos. Para arrastrar en el navegador, activa el modo móvil de las herramientas
de desarrollador (los gestos responden al tacto), o usa los botones.

## Estructura

```
App.tsx                 Pantallas (permiso, tarjetas, botones)
src/SwipeCard.tsx       Tarjeta con los 4 gestos y las etiquetas
src/LastActionBar.tsx   Icono de la última acción + DESHACER (5 s)
src/GroupPicker.tsx     Elegir o crear grupo
src/usePicturinder.ts   Lógica: cola de fotos, deshacer, lotes de cambios
src/media.ts            Acceso a la galería (expo-media-library)
src/storage.ts          Lo que se recuerda entre sesiones
src/ui.tsx              Glifos, botones redondos y colores de cada acción
src/theme.ts            Colores y tipografía (Inter Tight)
src/*.web.ts            Solo para la vista previa en el navegador
assets/                 Icono (foto + mano con el dedo)
```


## Modo Correo (Gmail): configuración en Google Cloud

Para que Zasca pueda entrar en tu Gmail, Google necesita saber que la app es tuya (una sola vez):

1. Huella SHA-1 de la app: `npx.cmd eas-cli@latest credentials -p android` → perfil *preview* → copia **SHA1 Fingerprint**.
2. En console.cloud.google.com: crea un proyecto (por ejemplo «Zasca»).
3. *APIs y servicios → Biblioteca*: activa **Gmail API**.
4. *Google Auth Platform* (pantalla de consentimiento): tipo **Externo**, nombre «Zasca», tu email; en *Público* deja la app en **Prueba** y añade tu Gmail como **usuario de prueba**.
5. *Clientes → Crear cliente*: tipo **Android**, paquete `com.picturinder.app` y la **SHA-1** del paso 1.
6. Vuelve a compilar la app (`eas build`). Al pulsar «Conectar con Gmail» saldrá el aviso de «app no verificada»: es normal en modo prueba → *Continuar*.

En modo prueba Google puede pedir volver a iniciar sesión cada 7 días.
Lo que se elimina va a la **Papelera de Gmail** (30 días para recuperarlo); Zasca nunca borra para siempre.
