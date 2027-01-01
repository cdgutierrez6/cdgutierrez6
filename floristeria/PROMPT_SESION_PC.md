# Prompt para terminar la floristería desde el computador

Abre una sesión nueva de Claude Code en una carpeta vacía y pega este texto:

```text
Quiero terminar mi floristería a mi gusto y publicarla como una página independiente.

El código:
git clone -b claude/quirky-darwin-yeaz6n https://github.com/cdgutierrez6/cdgutierrez6.git floristeria-web
La tienda está en floristeria-web/floristeria (React, TypeScript, Vite, Three.js). Lee su README.md.

Primero, sin publicar nada:
1. Ejecuta npm install y npm run dev, y dame la dirección local para verla.
2. Pregúntame qué quiero cambiar: nombre (hoy dice "Bruma Flora", que es provisional), WhatsApp,
   productos, precios, colores, fotos y zonas de entrega.
3. Haz los cambios y muéstramelos hasta que yo diga que está lista. Luego corre npm test y
   npm run build, y guarda los cambios en la misma rama.

Solo cuando yo diga "publícala":
4. Publícala en Google Cloud Run con mi gcloud, en un proyecto NUEVO solo para la floristería,
   con el servicio "floristeria" en la región us-east4. Guíate por publicar-google.sh.
5. Pon --project en cada comando. No cambies el proyecto ni la cuenta por defecto de gcloud.
6. Antes de crear el proyecto o vincular la facturación, pregúntame.

Reglas:
- No toques ni sobrescribas ningún proyecto, servicio o carpeta que ya exista.
- Antes de cada paso, explícame en palabras sencillas qué vas a hacer.
```
