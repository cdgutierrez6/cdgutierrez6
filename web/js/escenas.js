/* escenas.js: las fotos y el video. Calcula el encuadre "cover" de cada foto y mueve sus capas.
   Todo lo que se dibuja encima (marcadores, ondas, luces) pide sus coordenadas a punto(). */
(function () {
  'use strict';
  var R = window.Rastro = window.Rastro || {};

  var MARGEN_VERTICAL = 56; // px que baja la foto en pantallas verticales

  function acotar(v, min, max) { return Math.min(max, Math.max(min, v)); }
  function suavizar(t) { return t * t * (3 - 2 * t); }

  R.Escenas = function (raiz, opciones) {
    var FOTOS = R.Encuadres.FOTOS, ANCHO = R.Encuadres.ANCHO, ALTO = R.Encuadres.ALTO;
    var ligero = opciones.ligero, reducido = opciones.reducido;
    var escenas = Array.prototype.slice.call(raiz.querySelectorAll('.escena'));
    var lienzos = escenas.map(function (e) { return e.querySelector('.lienzo'); });
    var camion = raiz.querySelector('.camion');
    var frenada = raiz.querySelector('.foto-frenada');
    var video = raiz.querySelector('video');
    var velo = raiz.querySelector('.velo');
    var destello = document.querySelector('.destello');
    var cajas = [];
    var giros = escenas.map(function () { return { dx: 0, dy: 0, s: 1, ox: 0.5, oy: 0.5 }; });
    var camionDesp = { dx: 0, dy: 0, s: 1 };
    var cargadas = [true, false, false, false];
    var videoPedido = false, frenoSuave = 0, impulsoSuave = 0;

    var caja03 = FOTOS[1].camion;
    camion.style.left = caja03[0] * 100 + '%';
    camion.style.top = caja03[1] * 100 + '%';
    camion.style.width = caja03[2] * 100 + '%';
    camion.style.height = caja03[3] * 100 + '%';

    function cargar(i) {
      if (i < 0 || i >= escenas.length || cargadas[i]) return;
      cargadas[i] = true;
      escenas[i].querySelectorAll('img[data-src]').forEach(function (img) {
        img.src = ligero && img.dataset.srcM ? img.dataset.srcM : img.dataset.src;
      });
    }

    /** El video solo se descarga si se va a ver: ni con "reducir movimiento" ni con ahorro de datos. */
    function pedirVideo() {
      if (videoPedido || !video || reducido) return;
      var red = navigator.connection;
      if (red && (red.saveData || /2g/.test(red.effectiveType || ''))) return; // queda la foto
      videoPedido = true;
      video.muted = true;
      video.src = ligero ? video.dataset.srcM : video.dataset.src;
    }

    function medir(W, H) {
      FOTOS.forEach(function (e, i) {
        var alto = H > W ? Math.min(H, W * 9 / (16 * e.visible)) : H;
        // En vertical la foto baja un poco para no quedar tapada por la navegación y el registro.
        var arriba = H > W ? Math.min(MARGEN_VERTICAL, H - alto) : 0;
        // "cover", pero sin recortar en vertical más de lo que permite e.alto
        var k = Math.min(Math.max(W / ANCHO, alto / ALTO), alto / (ALTO * e.alto));
        var w = ANCHO * k, h = ALTO * k;
        // Si la foto no llega a lo ancho, se pega a la derecha: a la izquierda va el texto.
        var x = w < W - 1 ? W - w : acotar(W / 2 - w * e.sujeto[0], W - w, 0);
        var y = arriba + acotar(alto / 2 - h * e.sujeto[1], alto - h, 0);
        cajas[i] = { x: x, y: y, w: w, h: h };
        escenas[i].style.setProperty('--alto', (arriba + alto) + 'px');
        escenas[i].style.setProperty('--hueco', Math.max(0, x) + 'px');
        escenas[i].classList.toggle('escena-corta', arriba + alto < H - 1);
        escenas[i].classList.toggle('escena-estrecha', x > 1);
        var st = lienzos[i].style;
        st.width = w + 'px'; st.height = h + 'px'; st.left = x + 'px'; st.top = y + 'px';
      });
    }

    /** Fracción (u, v) de la foto i a píxeles de pantalla, incluyendo zoom y parallax actuales. */
    function punto(i, u, v, enCamion) {
      var caja = cajas[i], g = giros[i];
      var px = u * caja.w, py = v * caja.h;
      if (enCamion) { // el recorte se escala desde su centro y se desplaza aparte
        var cx = (caja03[0] + caja03[2] / 2) * caja.w, cy = (caja03[1] + caja03[3] / 2) * caja.h;
        px = cx + (px - cx) * camionDesp.s + camionDesp.dx;
        py = cy + (py - cy) * camionDesp.s + camionDesp.dy;
      }
      var ox = g.ox * caja.w, oy = g.oy * caja.h;
      return { x: caja.x + ox + (px - ox) * g.s + g.dx, y: caja.y + oy + (py - oy) * g.s + g.dy };
    }

    /** Cuántos píxeles de pantalla mide un píxel de la foto de 1920 px de ancho. */
    function escala(i) { return cajas[i].w / ANCHO * giros[i].s; }

    /** Aplica el estado del cuadro y devuelve cuánto se ve cada escena (0..1). */
    function actualizar(e) {
      var ultima = escenas.length - 1;
      var base = Math.min(Math.floor(e.s), ultima), f = e.s - base;
      var mezcla = base === ultima ? 0
        : reducido ? (f < 0.5 ? 0 : 1) : suavizar(acotar((f - 0.28) / 0.5, 0, 1));
      var k = Math.min(1, e.dt * 7);
      frenoSuave += ((e.frenando ? 1 : 0) - frenoSuave) * k;
      impulsoSuave += ((e.acelerando ? 1 : 0) - impulsoSuave) * k;
      var temblor = reducido || e.pausado ? 0 : frenoSuave * 9;
      var tx = temblor ? (Math.random() - 0.5) * temblor : 0;
      var ty = temblor ? (Math.random() - 0.5) * temblor : 0;
      var pesos = [0, 0, 0, 0];
      pesos[base] = 1 - mezcla;
      if (base < ultima) pesos[base + 1] = mezcla;

      cargar(base); cargar(base + 1); if (f > 0.6) cargar(base + 2);

      escenas.forEach(function (el, i) {
        var op = i === base ? 1 : i === base + 1 ? mezcla : 0;
        el.style.opacity = op;
        el.style.visibility = op > 0.001 ? 'visible' : 'hidden';
        if (op <= 0.001) return;
        var enc = FOTOS[i], g = giros[i], fuga = enc.fuga || enc.sujeto;
        var empuje = reducido ? 0 : (i === base ? mezcla : 1 - mezcla) * 0.14;
        g.ox = fuga[0]; g.oy = fuga[1];
        g.s = 1.035 + empuje + (i === 3 && !reducido ? impulsoSuave * 0.12 : 0);
        g.dx = -e.mx * 9 + tx; g.dy = -e.my * 6 + ty;
        var st = lienzos[i].style;
        st.transformOrigin = fuga[0] * 100 + '% ' + fuga[1] * 100 + '%';
        st.transform = 'translate3d(' + g.dx + 'px,' + g.dy + 'px,0) scale(' + g.s + ')';
      });

      if (base <= 1) {
        var vaiven = reducido || e.pausado ? 0 : Math.sin(e.t * 13) * 1.3 * Math.min(1.6, e.kmh / 70);
        camionDesp.dx = e.mx * 20; camionDesp.dy = e.my * 9 + vaiven;
        camionDesp.s = reducido ? 1 : 1 + acotar(e.s - 0.6, 0, 0.8) * 0.05 + impulsoSuave * 0.05;
        camion.style.transform = 'translate3d(' + camionDesp.dx + 'px,' + camionDesp.dy + 'px,0) scale(' + camionDesp.s + ')';
      }

      frenada.style.opacity = frenoSuave;
      velo.style.opacity = reducido ? 0 : Math.sin(Math.PI * mezcla) * 0.55;
      destello.style.opacity = reducido ? frenoSuave * 0.35 : frenoSuave * (0.6 + 0.4 * Math.sin(e.t * 20));

      if (video) {
        if (base === 0 && !e.pausado && e.visible) {
          pedirVideo();
          if (video.paused && videoPedido) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
          video.playbackRate = e.frenando ? 0.3 : e.acelerando ? 1.9 : 1;
        } else if (!video.paused) {
          video.pause();
        }
      }
      return pesos;
    }

    return {
      medir: medir,
      actualizar: actualizar,
      punto: punto,
      escala: escala,
      pausarVideo: function () { if (video && !video.paused) video.pause(); },
      intensidad: function () { return { freno: frenoSuave, impulso: impulsoSuave }; }
    };
  };
})();
