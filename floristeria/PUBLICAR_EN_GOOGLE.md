# Publicar la tienda en Google Cloud Run

Cada página va en su propio proyecto de Google, con su propia dirección. Esta va en un proyecto nuevo
`floristeria-…`, con un servicio llamado `floristeria`, y no toca ningún otro proyecto.

> **Antes de publicar:** así como está, cualquiera la verá con precios de ejemplo, nombre provisional y
> sin tu WhatsApp. Para vender, edita primero `src/config/negocio.ts` (ver [README.md](README.md)).
>
> **Costo:** Cloud Run exige una cuenta de facturación en el proyecto. Tiene una capa gratuita y un sitio
> con pocas visitas debería caber en ella, pero no está garantizado: deja una alerta de presupuesto.

## Pasos

1. Abre https://shell.cloud.google.com con tu cuenta de Google.
2. Pega esta línea y pulsa Enter:

```bash
git clone --depth 1 -b claude/quirky-darwin-yeaz6n https://github.com/cdgutierrez6/cdgutierrez6.git floristeria-web && bash floristeria-web/floristeria/publicar-google.sh
```

3. Responde `s` cuando pregunte si crea el proyecto y si vincula la facturación.
4. Al terminar muestra la dirección `https://….run.app` de la floristería.

Para actualizarla después:

```bash
cd ~/floristeria-web && git pull && bash floristeria/publicar-google.sh
```

## Para aparecer en las búsquedas y en Maps

Publicar no basta para salir en Google. Cuando la tienda tenga datos reales:

1. **Perfil de Empresa** (https://business.google.com, gratis): con tu teléfono y tu dirección o zona de
   entrega reales. Es lo que te muestra en Maps y en búsquedas como "floristería en Manizales".
2. **Search Console** (https://search.google.com/search-console): agrega la dirección de la tienda y pide
   que la indexen.

Mientras esté en modo demostración conviene no pedir que la indexen.
