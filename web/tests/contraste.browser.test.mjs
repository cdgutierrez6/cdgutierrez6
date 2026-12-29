// R10: el texto se lee sobre la escena 3D (de noche y al amanecer), sobre las fotos y sobre varios
// cuadros del video (WCAG 1.4.3).
// Se fotografía la página con las letras ocultas (las sombras se quedan) y se compara el color de cada
// texto con el fondo MÁS CLARO que tiene detrás (percentil 98, para no contar gotas sueltas de lluvia).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirSesion, sleep, skip } from './helpers/pagina.mjs';

const PANTALLAS = [[320, 568], [1440, 900]];
const CUADROS_DEL_VIDEO = [0.2, 2.2, 4.4, 6.6, 8.4]; // segundos
const MUESTRAS_3D = 3; // la escena se mueve: se miran varios momentos
const PERCENTIL = 0.98;
const OCULTAR_LETRAS = `.panel, .panel * { color: transparent !important; -webkit-text-fill-color: transparent !important; }
  .panel em { background: none !important; filter: none !important; }`;
const PLAZO = { skip, timeout: 180_000 };

let sesion;
before(async () => { if (!skip) sesion = await abrirSesion(); });
after(async () => { await sesion?.cerrar(); });

/** Corre en la página: color, mínimo exigido y cajas de cada texto del panel de la estación `i`. */
function sondaTextos(i) {
  const panel = document.querySelectorAll('main section')[i].querySelector('.panel');
  return [...panel.querySelectorAll('h1, h2, .station, p:not(.fallback)')].map((el) => {
    const estilo = getComputedStyle(el);
    const tamano = parseFloat(estilo.fontSize);
    const rango = document.createRange();
    rango.selectNodeContents(el);
    const grande = tamano >= 24 || (tamano >= 18.66 && Number(estilo.fontWeight) >= 700);
    // El título tiene una palabra en otro color: manda el que menos contraste dé.
    const colores = [estilo.color, ...[...el.querySelectorAll('em')].map((e) => getComputedStyle(e).color)];
    return {
      texto: el.textContent.trim().slice(0, 30), minimo: grande ? 3 : 4.5,
      colores: colores.map((c) => c.match(/[\d.]+/g).slice(0, 3).map(Number)),
      cajas: [...rango.getClientRects()].map((r) => [r.left, r.top, r.width, r.height]),
    };
  });
}

/** Corre en la página: luminancia relativa del fondo (percentil pedido) dentro de las cajas de cada texto. */
async function sondaFondo(png, textos, percentil) {
  const imagen = new Image();
  imagen.src = 'data:image/png;base64,' + png;
  await imagen.decode();
  const lienzo = document.createElement('canvas');
  lienzo.width = imagen.width;
  lienzo.height = imagen.height;
  const g = lienzo.getContext('2d', { willReadFrequently: true });
  g.drawImage(imagen, 0, 0);
  const canal = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return textos.map((t) => {
    const luces = [];
    for (const [x, y, w, h] of t.cajas) {
      const desdeX = Math.max(0, Math.floor(x)), desdeY = Math.max(0, Math.floor(y));
      const anchoCaja = Math.min(lienzo.width - desdeX, Math.ceil(w)), altoCaja = Math.min(lienzo.height - desdeY, Math.ceil(h));
      if (anchoCaja <= 0 || altoCaja <= 0) continue;
      const { data } = g.getImageData(desdeX, desdeY, anchoCaja, altoCaja);
      for (let p = 0; p < data.length; p += 8) luces.push(0.2126 * canal(data[p]) + 0.7152 * canal(data[p + 1]) + 0.0722 * canal(data[p + 2]));
    }
    luces.sort((a, b) => a - b);
    return luces[Math.floor(luces.length * percentil)];
  });
}

const luminancia = ([r, g, b]) => [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  .reduce((suma, v, i) => suma + v * [0.2126, 0.7152, 0.0722][i], 0);
const contraste = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Lista de textos que no llegan a su mínimo en lo que se ve ahora mismo. */
async function faltasDeContraste(pagina, i, donde) {
  const textos = await pagina.evaluar(`(${sondaTextos})(${i})`);
  await pagina.evaluar(`document.head.insertAdjacentHTML('beforeend', ${JSON.stringify(`<style id="sin-letras">${OCULTAR_LETRAS}</style>`)})`);
  await sleep(120);
  const png = await pagina.fotografiar();
  await pagina.evaluar(`document.getElementById('sin-letras').remove()`);
  const fondos = await pagina.evaluar(`(${sondaFondo})(${JSON.stringify(png)}, ${JSON.stringify(textos)}, ${PERCENTIL})`);
  return textos.flatMap((t, k) => {
    const peor = Math.min(...t.colores.map((c) => contraste(luminancia(c), fondos[k])));
    return peor >= t.minimo ? [] : [`${donde} "${t.texto}": ${peor.toFixed(2)}:1 (mínimo ${t.minimo}:1)`];
  });
}

/** Congela la escena y carga el video como blob, que sí permite saltar a cualquier segundo. */
async function congelarVideo(pagina) {
  await pagina.esperar(`!!document.querySelector('video').getAttribute('src')`, 'se pide el video');
  await pagina.evaluar(`document.getElementById('pause').click()`);
  await pagina.evaluar(`(async () => {
    const video = document.querySelector('video');
    const blob = await (await fetch(video.getAttribute('src'))).blob();
    const lista = new Promise((ok) => video.addEventListener('loadeddata', ok, { once: true }));
    video.src = URL.createObjectURL(blob);
    await lista;
  })()`);
}

async function saltarA(pagina, segundo) {
  await pagina.evaluar(`new Promise((ok) => { const v = document.querySelector('video'); v.addEventListener('seeked', ok, { once: true }); v.currentTime = ${segundo}; })`);
  await sleep(150);
}

for (const [ancho, alto] of PANTALLAS) {
  test(`${ancho}x${alto}: el texto contrasta sobre la escena 3D, de noche y al amanecer`, PLAZO, async () => {
    const pagina = await sesion.abrir({ ancho, alto });
    const faltas = [];
    for (const momento of ['noche', 'amanecer']) {
      if (momento === 'amanecer') {
        await pagina.evaluar(`document.querySelector('[data-toggle="amanecer"]').click()`);
        await sleep(1600); // la luz del alba entra con una transición de 1,4 s
      }
      for (let i = 0; i < 4; i++) {
        await pagina.irA(i);
        for (let m = 0; m < MUESTRAS_3D; m++) {
          faltas.push(...await faltasDeContraste(pagina, i, `3D ${momento}, estación ${i}`));
          await sleep(1100);
        }
      }
    }
    assert.deepEqual(faltas, []);
  });

  test(`${ancho}x${alto}: el texto contrasta con las fotos y con el video`, PLAZO, async () => {
    const pagina = await sesion.abrir({ ancho, alto });
    await pagina.evaluar(`document.querySelector('[data-toggle="mapa"]').click()`);
    const faltas = [];
    await pagina.irA(0);
    await congelarVideo(pagina);
    for (const segundo of CUADROS_DEL_VIDEO) {
      await saltarA(pagina, segundo);
      faltas.push(...await faltasDeContraste(pagina, 0, `video ${segundo}s`));
    }
    for (let i = 1; i < 4; i++) {
      await pagina.irA(i);
      faltas.push(...await faltasDeContraste(pagina, i, `estación ${i}`));
    }
    assert.deepEqual(faltas, []);
  });
}

test('la medición de contraste detecta un texto apagado', PLAZO, async () => {
  const pagina = await sesion.abrir({ ancho: 1440, alto: 900 });
  await pagina.irA(1);
  await pagina.evaluar(`document.querySelector('#senal .panel p').style.color = 'rgb(48, 62, 84)'`);
  const faltas = await faltasDeContraste(pagina, 1, 'mutación');
  assert.equal(faltas.length, 1, `se esperaba una falta y hubo: ${faltas.join(' | ')}`);
});
