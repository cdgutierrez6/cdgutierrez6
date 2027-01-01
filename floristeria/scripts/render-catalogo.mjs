// Renderiza cada producto a public/img/render/<id>.webp con un navegador sin interfaz.
// Requiere Playwright: npm i -D playwright && npx playwright install chromium
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const destino = new URL('../public/img/render/', import.meta.url);
await mkdir(destino, { recursive: true });

const servidor = await createServer({ server: { port: 5199 }, logLevel: 'error' });
await servidor.listen();
const navegador = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const pagina = await navegador.newPage();
  pagina.on('pageerror', (e) => console.error('Error en la página:', e.message));
  await pagina.goto('http://localhost:5199/render.html');
  await pagina.waitForFunction(() => 'catalogo' in window, null, { timeout: 60000 });
  const solicitados = process.argv.slice(2);
  const ids = solicitados.length ? solicitados : await pagina.evaluate(() => window.catalogo.ids);
  for (const id of ids) {
    const datos = await pagina.evaluate((i) => window.catalogo.render(i), id);
    const binario = Buffer.from(datos.split(',')[1], 'base64');
    await writeFile(new URL(`${id}.webp`, destino), binario);
    console.log(`${id}.webp  ${(binario.length / 1024).toFixed(0)} KB`);
  }
} finally {
  await navegador.close();
  await servidor.close();
}
