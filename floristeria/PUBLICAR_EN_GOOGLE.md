# Publicar la tienda en Google Cloud Run

Es el mismo servicio que usa LootCar. La tienda queda en una dirección `https://….run.app`.
Ya está preparada: `Dockerfile` la compila y `nginx.conf` la sirve con las cabeceras de seguridad.

> **Antes de publicar:** así como está, cualquiera la verá con precios de ejemplo, nombre provisional y
> sin tu WhatsApp. Para vender, edita primero `src/config/negocio.ts` (ver [README.md](README.md)).
>
> **Costo:** Cloud Run exige una cuenta de facturación en el proyecto. Tiene una capa gratuita y un sitio
> con pocas visitas debería caber en ella, pero no está garantizado: deja una alerta de presupuesto.

## Texto para pegar en Claude Code, en tu computador

```text
Publica mi floristería en Google Cloud Run, igual que estamos haciendo con lootcar.

1. Descarga el código en una carpeta nueva junto a mis otros proyectos (no dentro de lootcar):
   git clone --depth 1 -b claude/quirky-darwin-yeaz6n https://github.com/cdgutierrez6/cdgutierrez6.git bruma-flora
2. Usa el mismo gcloud y la misma cuenta de lootcar, pero en un proyecto aparte llamado bruma-flora
   (o el ID que quede libre). Es un sitio estático: no necesita base de datos ni secretos.
3. Antes de vincular la facturación a ese proyecto, o si algo puede costar dinero, detente y pregúntame.
4. Activa las APIs que hagan falta (run, cloudbuild, artifactregistry) y, desde
   bruma-flora/floristeria, ejecuta:
   gcloud run deploy bruma-flora --source . --project ID_DEL_PROYECTO --region us-east4 --allow-unauthenticated --min-instances=0 --max-instances=2
5. Abre la dirección .run.app que entregue, comprueba que se vean la tienda y las flores en 3D, y dámela.

No toques nada del proyecto lootcar.
```

Los mismos comandos sirven en Cloud Shell (https://shell.cloud.google.com).
Si el código ya está en la rama `main`, quita `-b claude/quirky-darwin-yeaz6n`.

Para actualizar la tienda después: `git pull` y el mismo `gcloud run deploy`.

## Para aparecer en las búsquedas y en Maps

Publicar no basta para salir en Google. Cuando la tienda tenga datos reales:

1. **Perfil de Empresa** (https://business.google.com, gratis): con tu teléfono y tu dirección o zona de
   entrega reales. Es lo que te muestra en Maps y en búsquedas como "floristería en Manizales".
2. **Search Console** (https://search.google.com/search-console): agrega la dirección de la tienda y pide
   que la indexen.

Mientras esté en modo demostración conviene no pedir que la indexen.
