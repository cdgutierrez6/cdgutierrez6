# Publicar la tienda en Google

El alojamiento de Google para un sitio como este es **Firebase Hosting**. Tiene plan gratuito (Spark) y
entrega una dirección `https://TU-PROYECTO.web.app`. Google Sites no sirve: no permite subir el código
de la tienda, solo incrustar fragmentos o enlaces.

> **Antes de publicar:** así como está, cualquiera la verá con precios de ejemplo, nombre provisional y
> sin tu WhatsApp. Para vender, edita primero `src/config/negocio.ts` (ver [README.md](README.md)).

## Opción A: pegar en Claude en Chrome

Usa Google Cloud Shell, que ya trae la herramienta de Firebase y tu sesión de Google. No necesitas
instalar nada ni entregar claves.

```text
Publica mi tienda en Firebase Hosting usando mi sesión de Google.

1. Entra a https://console.firebase.google.com y crea un proyecto llamado "bruma-flora" sin Google
   Analytics. Quédate en el plan gratuito Spark: no actives Blaze ni agregues tarjeta. Anota el ID
   exacto del proyecto.
2. Abre https://shell.cloud.google.com y ejecuta en la terminal, una línea a la vez:
     node --version        (si es menor que 22, ejecuta: nvm install 22)
     git clone --depth 1 -b claude/quirky-darwin-yeaz6n https://github.com/cdgutierrez6/cdgutierrez6.git tienda
     cd tienda/floristeria
     npm ci
     npm run build
     firebase deploy --only hosting --project ID_DEL_PROYECTO
3. Si algo pide iniciar sesión o aceptar un pago, detente y pídeme que lo revise yo.
4. Abre https://ID_DEL_PROYECTO.web.app, comprueba que se vean la tienda y las flores en 3D, y dame
   el enlace.

No compres ni actives nada de pago y no me pidas claves de API.
```

Si el código ya está en la rama `main`, quita `-b claude/quirky-darwin-yeaz6n` del `git clone`.

## Opción B: desde tu computador

Requiere Node 22 o superior y Git. Crea antes el proyecto en la consola de Firebase (paso 1 de arriba).

```bash
git clone --depth 1 -b claude/quirky-darwin-yeaz6n https://github.com/cdgutierrez6/cdgutierrez6.git tienda
cd tienda/floristeria
npm ci
npm run build
npx firebase-tools login
npx firebase-tools deploy --only hosting --project ID_DEL_PROYECTO
```

Para actualizar la tienda después: `git pull`, `npm run build` y el mismo `deploy`.

## Para aparecer en las búsquedas y en Maps

Publicar no basta para salir en Google. Cuando la tienda tenga datos reales:

1. **Perfil de Empresa** (https://business.google.com, gratis): con tu teléfono y tu dirección o zona de
   entrega reales. Es lo que te muestra en Maps y en búsquedas como "floristería en Manizales".
2. **Search Console** (https://search.google.com/search-console): agrega la dirección `.web.app` y pide
   que la indexen.

Mientras esté en modo demostración conviene no pedir que la indexen.
