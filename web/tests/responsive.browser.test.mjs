// Responsive: la página cabe, se lee y se toca en la matriz de pantallas, en un Chrome de verdad.
// Ejecutar:  npm test  (desde web/).  CAPTURAS=<carpeta> guarda una imagen por pantalla y estación.
//
//   R1 sin scroll horizontal ni nada cortado a los lados     R5 áreas seguras (muesca)
//   R2 titular, texto y botones enteros y sin nada encima    R6 el sujeto (3D o foto) se ve y no queda tras el texto
//   R3 controles táctiles >= 44 px y sin pisarse             R7 girar a mitad del recorrido
//   R4 texto >= 12 px y cuerpo >= 16 px en táctil            R8 "reducir movimiento" a 320 px
//   (R10, el contraste, está en contraste.browser.test.mjs)
//
// Lo que NO prueba: un teléfono real (es emulación de Chrome), Safari ni Firefox, ni el gusto.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { abrirSesion, sleep, skip, WEB } from './helpers/pagina.mjs';

const MATRIZ = [[320, 568], [390, 844], [768, 1024], [844, 390], [1366, 657], [1440, 900]];
const CAMION_FOTO_MINIMO = 0.85;
// En 3D la cámara se mueve y un camión largo se sale un poco en algunos momentos.
const SUJETO_3D_VISIBLE = 0.6;
const SUJETO_3D_TAPADO = 0.35;
const MUESCA = 47;
const PLAZO = { skip, timeout: 120_000 };

let sesion;
before(async () => { if (!skip) sesion = await abrirSesion(); });
after(async () => { await sesion?.cerrar(); });

function revisar(m, donde) {
  assert.ok(m.scrollAncho <= m.ancho && m.bodyAncho <= m.ancho, `${donde} R1: documento de ${m.scrollAncho}px (body ${m.bodyAncho}px) en ${m.ancho}px`);
  assert.deepEqual(m.fuera, [], `${donde} R1: elementos fuera de la pantalla`);
  assert.deepEqual(m.tapados, [], `${donde} R2: contenido crítico tapado o cortado`);
  assert.deepEqual(m.pequenos, [], `${donde} R3: controles pequeños`);
  assert.deepEqual(m.solapes, [], `${donde} R3: controles solapados`);
  assert.deepEqual(m.diminutos, [], `${donde} R4: texto de menos de 12px`);
  assert.deepEqual(m.cuerpo, [], `${donde} R4: párrafos de menos de 16px en táctil`);
  assert.ok(m.sujetoVisible, `${donde} R6: el sujeto queda fuera de la pantalla`);
  const minimo = m.vista3D ? SUJETO_3D_VISIBLE : CAMION_FOTO_MINIMO;
  if (m.camion !== null) assert.ok(m.camion >= minimo, `${donde} R6: solo se ve el ${Math.round(m.camion * 100)} % del sujeto`);
  assert.ok(m.tapado <= SUJETO_3D_TAPADO, `${donde} R6: el texto tapa el ${Math.round(m.tapado * 100)} % del sujeto`);
}

for (const [ancho, alto] of MATRIZ) {
  test(`${ancho}x${alto}: cabe, se lee y se toca en las cuatro estaciones y al final, en 3D y en fotos`, PLAZO, async () => {
    const pagina = await sesion.abrir({ ancho, alto });
    for (const vista of ['3D', 'fotos']) {
      if (vista === 'fotos') await pagina.evaluar(`document.querySelector('[data-toggle="mapa"]').click()`);
      for (let i = 0; i < 4; i++) {
        await pagina.irA(i);
        await pagina.guardar(`${ancho}x${alto}-${vista}-${i}`);
        revisar(await pagina.medir(i), `${ancho}x${alto} ${vista}, estación ${i}:`);
      }
      await pagina.irAlFinal();
      revisar(await pagina.medir(3, 'footer'), `${ancho}x${alto} ${vista}, final:`);
    }
    assert.deepEqual(pagina.problemas, []);
  });
}

test('320x568 con "reducir movimiento": todo se lee, la escena está quieta y no vacía, y no baja el video', PLAZO, async () => {
  const pagina = await sesion.abrir({ ancho: 320, alto: 568, reducido: true });
  for (let i = 0; i < 4; i++) {
    await pagina.irA(i);
    revisar(await pagina.medir(i), `320x568 sin movimiento, estación ${i}:`);
  }
  await pagina.irA(0);
  const antes = await pagina.fotografiar();
  await sleep(700);
  assert.ok(antes === await pagina.fotografiar(), 'con "reducir movimiento" la escena se sigue moviendo');
  assert.equal(await pagina.evaluar(`document.getElementById('r-state').textContent`), 'En pausa');
  assert.equal(await pagina.evaluar(`document.querySelector('video').getAttribute('src')`), null);
  await pagina.evaluar(`document.getElementById('scene').style.visibility = 'hidden'`);
  assert.ok(antes !== await pagina.fotografiar(), 'el lienzo 3D no está pintando nada');
  assert.deepEqual(pagina.problemas, []);
});

test('girar el celular a mitad del recorrido deja el diseño coherente', PLAZO, async () => {
  const pagina = await sesion.abrir({ ancho: 390, alto: 844 });
  await pagina.irA(2);
  for (const [ancho, alto] of [[844, 390], [390, 844]]) {
    await pagina.tamano(ancho, alto, true);
    await pagina.irA(2);
    revisar(await pagina.medir(2), `tras girar a ${ancho}x${alto}:`);
  }
  assert.deepEqual(pagina.problemas, []);
});

test('844x390 con muesca: nada importante queda debajo de ella', PLAZO, async () => {
  const conMuesca = (lado) => sesion.cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: lado, bottom: lado ? 21 : 0, right: lado } });
  await conMuesca(MUESCA);
  try {
    const pagina = await sesion.abrir({ ancho: 844, alto: 390 });
    for (const i of [0, 3]) {
      await pagina.irA(i);
      const debajo = await pagina.evaluar(`[...document.querySelectorAll('.brand, .nav ul a, .ajuste, .dock, .log li, .panel > *')]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && (r.left < ${MUESCA} - 0.5 || r.right > innerWidth - ${MUESCA} + 0.5); })
        .map((el) => el.className || el.tagName)`);
      assert.deepEqual(debajo, [], `estación ${i} R5: bajo la muesca`);
    }
  } finally {
    await conMuesca(0); // la sesión de Chrome es de todo el archivo
  }
});

// Mutaciones sobre una COPIA del sitio: si la medición no las ve, las pruebas de arriba no sirven.
const MUTACIONES = [
  { que: 'un panel de 600 px fijos (R1)', archivo: 'css/rastro.css', agregar: '.panel { width: 600px !important; max-width: none !important; }', ve: (m) => m.fuera.length > 0 },
  { que: 'el tablero subido encima del texto (R2)', archivo: 'css/rastro.css', agregar: '.dock { bottom: 36% !important; }', ve: (m) => m.tapados.length > 0 },
  { que: 'botones de 20 px (R3)', archivo: 'css/rastro.css', agregar: '.ajuste { min-width: 0 !important; width: 20px !important; height: 20px !important; }', ve: (m) => m.pequenos.length > 0 },
  { que: 'la escena 3D sin dejar hueco al texto (R6)', archivo: 'js/mapa3d.js', cambiar: ['anchoLienzo / 2 - h.cx, altoLienzo / 2 - h.cy', '0, 0'], ve: (m) => m.tapado > SUJETO_3D_TAPADO },
];

for (const mutacion of MUTACIONES) {
  test(`la medición detecta ${mutacion.que}`, PLAZO, async () => {
    const copia = mkdtempSync(join(tmpdir(), 'rastro-mutacion-'));
    try {
      cpSync(WEB, copia, { recursive: true, filter: (origen) => basename(origen) !== 'tests' });
      const ruta = join(copia, mutacion.archivo);
      const original = readFileSync(ruta, 'utf8');
      if (mutacion.cambiar) assert.ok(original.includes(mutacion.cambiar[0]), 'la mutación ya no encuentra el código que cambia');
      writeFileSync(ruta, mutacion.cambiar ? original.replace(...mutacion.cambiar) : `${original}\n${mutacion.agregar}\n`);
      const pagina = await sesion.abrir({ ancho: 390, alto: 844, origen: await sesion.servir(copia) });
      await pagina.irA(0);
      await sleep(300);
      assert.ok(mutacion.ve(await pagina.medir(0)), 'la mutación pasó sin que nadie la viera');
    } finally {
      rmSync(copia, { recursive: true, force: true });
    }
  });
}
