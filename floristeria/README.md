# Bruma Flora · floristería virtual

Tienda en línea de flores con escena 3D, armador de ramos, flores con frutas, cotizador de bodas y
15 años y pedido por WhatsApp. React + TypeScript + Vite + Three.js. Flores y frutas se generan por código.

## Ejecutar

```bash
npm install
npm run dev        # desarrollo
npm test           # pruebas de fechas, carrito, pedido y cotización
npm run build      # revisión de tipos + versión de producción en dist/
npm run preview    # sirve dist/ con las mismas cabeceras de seguridad de producción
```

## Antes de vender

| Qué | Dónde |
| --- | --- |
| Nombre, ciudad, **número de WhatsApp**, Instagram | `src/config/negocio.ts` |
| Hora de corte, días sin entrega, zonas y costos, franjas, medios de pago | `src/config/negocio.ts` |
| Quitar el aviso de demostración (`modoDemo: false`) | `src/config/negocio.ts` |
| Productos y precios | `src/data/catalogo.ts` |
| Cestas y cajas de flores con frutas (sección aparte) | `src/data/frutales.ts` |
| Complementos y suscripciones | `src/data/extras.ts` |
| Precios por tallo del armador | `src/data/armador.ts` |
| Rangos de bodas y 15 años | `src/data/eventos.ts` |
| Fotos reales (`<id-del-producto>.webp/jpg/png`) | `src/assets/fotos/` |
| Vistas para girar (tira de 8 o 16 cuadros, `<id>.<cuadros>.webp`) | `src/assets/giros/`, generadas con `python scripts/recortar.py` desde `arte/giros/` (8) y `arte/giros16/` (16) |
| Confirmar las promesas de las preguntas frecuentes y el aviso de datos | `src/components/Extras.tsx` |

Además: verifica que el nombre "Bruma Flora" esté libre ante la SIC antes de usarlo como marca.

El nombre también está escrito en `index.html` (título y descripción para buscadores).

## Imágenes del catálogo

`npm run render` vuelve a generar `public/img/render/` a partir de la composición 3D de cada
producto. Requiere Playwright (`npm i -D playwright && npx playwright install chromium`).
Para fotos hiperrealistas, ver [PROMPT_FOTOS.md](PROMPT_FOTOS.md).

## Publicar en Google Cloud Run

Ver [PUBLICAR_EN_GOOGLE.md](PUBLICAR_EN_GOOGLE.md). `Dockerfile` compila la tienda y `nginx.conf` la sirve
con las mismas cabeceras de seguridad que `vercel.json`: si cambias unas, cambia las otras.

## Publicar en Vercel

Importa el repositorio y elige `floristeria` como *Root Directory*. `vercel.json` ya define las
cabeceras de seguridad. Al tener dominio, agrega `og:image`, `sitemap.xml` y datos estructurados
`Florist` con la dirección y el teléfono reales.

## Estructura

```
src/config, src/data   datos editables del negocio
src/domain             lógica pura y probada (fechas, carrito, pedido, cotización)
src/three              flores, arreglos, visor y escena de fondo
src/components         interfaz
src/state              carrito, movimiento y sonido
```

## Siguiente fase

1. Pago en línea (Wompi o Mercado Pago) con confirmación desde un servidor.
2. Backend con catálogo, inventario, pedidos y panel de administración (.NET o NestJS + PostgreSQL).
3. Precios validados en el servidor: hoy el total lo confirma la floristería por WhatsApp.
4. Páginas por ocasión para posicionar en buscadores (requiere renderizado estático).

Comparación con otras tiendas: [INVESTIGACION.md](INVESTIGACION.md).
