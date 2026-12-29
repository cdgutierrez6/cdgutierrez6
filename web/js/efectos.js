/* efectos.js: la capa 3D que va encima de las fotos (Three.js, cámara ortográfica en píxeles de
   pantalla). Cada "capa" crea sus objetos una vez y devuelve su función de actualización.
   Las posiciones salen de escenas.punto(), así siguen el zoom y el parallax de las fotos. */
(function () {
  'use strict';
  var R = window.Rastro = window.Rastro || {};

  var CIAN = 0x4fd8ff, AMBAR = 0xffb347, ROJO = 0xff4656, HIELO = 0xcfe6ff, BLANCO = 0xffffff;
  var ALTURA_ZONA = 0.24;   // alto de la pared de la geocerca, en radios
  var SEGUNDOS_PING = 0.85; // cada cuánto "reporta" el vehículo seguido

  R.Efectos = function (T, escenas, flota, opciones) {
    var ligero = opciones.ligero, reducido = opciones.reducido;
    var Enc = R.Encuadres, FOTOS = Enc.FOTOS;
    var escena = new T.Scene();
    var camara = new T.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
    camara.position.z = 1000;
    var W = 1, H = 1, llueve = true, pesos = [1, 0, 0, 0];

    // ---------- Utilidades ----------
    function textura(w, h, pintar) {
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      pintar(c.getContext('2d'));
      return new T.CanvasTexture(c);
    }
    function radial(paradas) {
      return textura(64, 64, function (g) {
        var r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        paradas.forEach(function (p) { r.addColorStop(p[0], 'rgba(255,255,255,' + p[1] + ')'); });
        g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      });
    }
    var TEX_BRILLO = radial([[0, 1], [0.25, 0.55], [1, 0]]);
    var TEX_SUAVE = radial([[0, 0.85], [0.55, 0.3], [1, 0]]);
    var TEX_RETICULA = textura(64, 64, function (g) {
      g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 6;
      g.beginPath(); g.arc(32, 32, 24, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(32, 32, 9, 0, Math.PI * 2); g.fill();
    });
    var TEX_ESTELA = textura(128, 16, function (g) {
      var l = g.createLinearGradient(0, 0, 128, 0);
      l.addColorStop(0, 'rgba(255,255,255,0)');
      l.addColorStop(0.7, 'rgba(255,255,255,.95)');
      l.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = l;
      g.beginPath(); g.ellipse(64, 8, 64, 5, 0, 0, Math.PI * 2); g.fill();
    });

    /** Todo se suma a la foto como luz y no usa profundidad: se dibuja encima.
        El canal alfa del canvas se deja en 0 a propósito: con la mezcla aditiva normal de Three,
        lo oscuro (la cola de una gota) quedaría opaco y taparía la foto con negro. */
    function ajustesLuz(extra) {
      return Object.assign({
        transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending,
        blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor
      }, extra);
    }
    function malla(geometria, color, opacidad) {
      return new T.Mesh(geometria, new T.MeshBasicMaterial(ajustesLuz({ color: color, opacity: opacidad, side: T.DoubleSide })));
    }
    function sprite(mapa, color) {
      var s = new T.Sprite(new T.SpriteMaterial(ajustesLuz({ map: mapa, color: color, opacity: 0 })));
      s.visible = false;
      escena.add(s);
      return s;
    }
    /** Nube de puntos o de líneas cuyos vértices se reescriben en cada cuadro. */
    function dinamica(Clase, vertices, material) {
      var g = new T.BufferGeometry();
      var pos = new T.BufferAttribute(new Float32Array(vertices * 3), 3);
      var color = new T.BufferAttribute(new Float32Array(vertices * 3), 3);
      g.setAttribute('position', pos);
      g.setAttribute('color', color);
      var objeto = new Clase(g, material);
      objeto.frustumCulled = false;
      escena.add(objeto);
      return { objeto: objeto, pos: pos, color: color, enviar: function () { pos.needsUpdate = true; color.needsUpdate = true; } };
    }
    function colocar(objeto, x, y) { objeto.position.set(x - W / 2, H / 2 - y, 0); }
    function dominante(p) {
      var m = 0;
      for (var i = 1; i < p.length; i++) if (p[i] > p[m]) m = i;
      return m;
    }
    /** Escena del camión que manda ahora (1 = Señal, 3 = Control) y cuánto se ve. */
    function delCamion(p) { return { i: p[3] > p[1] ? 3 : 1, w: Math.min(1, p[1] + p[3]) }; }

    function posicion(i, v) {
      var f = i === 0 ? Enc.enAutopista(v) : Enc.enPatio(v);
      var p = escenas.punto(i, f.u, f.v);
      p.cercania = f.cercania;
      return p;
    }
    /** De dónde salen las ondas en la escena i: la antena del camión o el marcador seguido. */
    function origenSenal(i) {
      if (i === 1 || i === 3) {
        var a = FOTOS[i].antena, p = escenas.punto(i, a[0], a[1], i === 1);
        p.radio = 30 + 130 * escenas.escala(i); p.achatado = 0.85;
        return p;
      }
      var q = posicion(i, flota.seleccionado);
      q.radio = 44; q.achatado = 0.45;
      return q;
    }

    // ---------- Ondas (señal, avisos y toques) ----------
    var GEO_ONDA = new T.RingGeometry(0.92, 1, 56);
    var ondasVivas = [], ondasLibres = [];
    function onda(x, y, color, radio, vida, achatado) {
      var o = ondasLibres.pop();
      if (!o) { o = { malla: malla(GEO_ONDA, color, 0) }; escena.add(o.malla); }
      o.malla.material.color.setHex(color);
      o.x = x; o.y = y; o.t = 0; o.radio = radio; o.vida = vida; o.achatado = achatado;
      ondasVivas.push(o);
    }
    function capaOndas() {
      return function (c) {
        for (var i = ondasVivas.length - 1; i >= 0; i--) {
          var o = ondasVivas[i];
          o.t += c.dtm;
          var f = o.t / o.vida;
          if (f >= 1) { o.malla.visible = false; ondasVivas.splice(i, 1); ondasLibres.push(o); continue; }
          var r = 4 + o.radio * f;
          o.malla.visible = true;
          colocar(o.malla, o.x, o.y);
          o.malla.scale.set(r, r * o.achatado, 1);
          o.malla.material.opacity = (1 - f) * 0.9;
        }
      };
    }
    function capaSenal() {
      var reloj = 0;
      return function (c) {
        reloj += c.dtm;
        if (reloj < SEGUNDOS_PING) return;
        reloj = 0;
        var i = dominante(c.pesos);
        if (!c.pesos[i]) return; // vista de mapa: solo ambiente, las señales las dibuja el mapa
        var o = origenSenal(i);
        onda(o.x, o.y, CIAN, o.radio, 1.5, o.achatado);
      };
    }

    // ---------- Ambiente: lluvia, salpicaduras, niebla y polvo ----------
    function capaLluvia() {
      var n = ligero ? 300 : 850, gotas = [];
      var lineas = dinamica(T.LineSegments, n * 2, new T.LineBasicMaterial(ajustesLuz({ vertexColors: true })));
      for (var i = 0; i < n; i++) {
        var p = 0.3 + Math.random() * 0.9; // profundidad: las cercanas caen más rápido y brillan más
        gotas.push({ x: Math.random() * 1.3 - 0.15, y: Math.random(), p: p });
        var c = 0.1 + 0.36 * p;
        lineas.color.array.set([c * 0.75, c * 0.86, c, 0, 0, 0], i * 6);
      }
      return function (cuadro) {
        lineas.objeto.visible = llueve;
        if (!llueve) return;
        var sesgo = 0.12 + cuadro.mx * 0.14, pos = lineas.pos.array;
        gotas.forEach(function (g, k) {
          g.y += cuadro.dtm * (0.55 + g.p) * 1.15;
          g.x += cuadro.dtm * sesgo * g.p;
          if (g.y > 1.05) { g.y = -0.05; g.x = Math.random() * 1.3 - 0.15; }
          var x = g.x * W - W / 2, y = H / 2 - g.y * H, largo = 10 + 24 * g.p;
          pos[k * 6] = x; pos[k * 6 + 1] = y;
          pos[k * 6 + 3] = x - largo * sesgo; pos[k * 6 + 4] = y + largo;
        });
        lineas.enviar();
      };
    }
    function capaSalpicaduras() {
      var geo = new T.RingGeometry(0.72, 1, 20), gotas = [];
      for (var i = 0; i < (ligero ? 12 : 34); i++) {
        var m = malla(geo, HIELO, 0);
        escena.add(m);
        gotas.push({ malla: m, edad: Math.random() * 0.5, vida: 0.5, x: Math.random(), y: 0.66 + Math.random() * 0.34 });
      }
      return function (c) {
        gotas.forEach(function (g) {
          g.malla.visible = llueve;
          if (!llueve) return;
          g.edad += c.dtm;
          if (g.edad > g.vida) {
            g.edad = 0; g.vida = 0.35 + Math.random() * 0.35;
            g.x = Math.random(); g.y = 0.66 + Math.random() * 0.34;
          }
          var f = g.edad / g.vida, r = 2 + f * 13;
          colocar(g.malla, g.x * W, g.y * H);
          g.malla.scale.set(r, r * 0.34, 1);
          g.malla.material.opacity = (1 - f) * 0.4;
        });
      };
    }
    function capaNiebla() {
      var bancos = [];
      for (var i = 0; i < 6; i++) {
        bancos.push({ s: sprite(TEX_SUAVE, 0x7f9fd0), x: Math.random(), y: 0.42 + (i % 3) * 0.17, rapidez: 0.006 + i * 0.003 });
      }
      return function (c) {
        bancos.forEach(function (b) {
          b.x += c.dtm * b.rapidez;
          if (b.x > 1.4) b.x = -0.4;
          colocar(b.s, b.x * W, b.y * H);
          b.s.scale.set(W * 0.75, H * 0.3, 1);
          b.s.material.opacity = llueve ? 0.085 : 0.05;
          b.s.visible = true;
        });
      };
    }
    function capaPolvo() {
      var n = ligero ? 60 : 170, motas = [];
      var nube = dinamica(T.Points, n, new T.PointsMaterial(ajustesLuz({ size: 5, map: TEX_BRILLO, vertexColors: true })));
      for (var i = 0; i < n; i++) {
        var p = 0.2 + Math.random() * 0.8, calida = i % 3 === 0;
        motas.push({ x: Math.random(), y: Math.random(), p: p, fase: Math.random() * 6.28 });
        nube.color.array.set(calida ? [p * 0.8, p * 0.55, p * 0.2] : [p * 0.3, p * 0.55, p * 0.8], i * 3);
      }
      return function (c) {
        var pos = nube.pos.array;
        motas.forEach(function (m, k) {
          m.y -= c.dtm * 0.02 * m.p;
          if (m.y < -0.02) m.y = 1.02;
          pos[k * 3] = m.x * W - W / 2 + Math.sin(c.t * 0.6 + m.fase) * 22 * m.p - c.mx * 26 * m.p;
          pos[k * 3 + 1] = H / 2 - m.y * H;
        });
        nube.enviar();
      };
    }

    // ---------- Geocerca (escena 2) ----------
    function capaGeocerca() {
      var zona = new T.Group();
      zona.rotation.x = -Enc.INCLINACION_ZONA;
      escena.add(zona);
      var partes = [];
      function parte(geometria, opacidad) {
        var m = malla(geometria, CIAN, opacidad);
        m.userData.opacidad = opacidad;
        partes.push(m);
        return m;
      }
      var pared = new T.CylinderGeometry(1, 1, ALTURA_ZONA, 72, 1, true);
      pared.rotateX(Math.PI / 2);
      pared.translate(0, 0, ALTURA_ZONA / 2);
      var aroAlto = parte(new T.TorusGeometry(1, 0.005, 8, 120), 0.7);
      aroAlto.position.z = ALTURA_ZONA;
      zona.add(parte(new T.CircleGeometry(1, 72), 0.07), parte(pared, 0.11), parte(new T.TorusGeometry(1, 0.009, 8, 120), 0.9), aroAlto);
      var barrido = parte(new T.CircleGeometry(1, 40, 0, Math.PI / 3), 0.14);
      zona.add(barrido);
      var postes = new T.Group(), geoPoste = new T.BoxGeometry(0.006, 0.006, ALTURA_ZONA);
      var poste = parte(geoPoste, 0.45);
      for (var n = 0; n < 24; n++) {
        var copia = n ? new T.Mesh(geoPoste, poste.material) : poste;
        var a = n / 24 * Math.PI * 2;
        copia.position.set(Math.cos(a), Math.sin(a), ALTURA_ZONA / 2);
        postes.add(copia);
      }
      zona.add(postes);
      var pulsos = [0, 1, 2].map(function () {
        var p = malla(new T.TorusGeometry(1, 0.006, 6, 120), CIAN, 0);
        zona.add(p);
        return p;
      });
      return function (c) {
        var w = c.pesos[2];
        zona.visible = w > 0.02;
        if (!zona.visible) return;
        var z = FOTOS[2].zona, centro = escenas.punto(2, z[0], z[1]), r = z[2] * Enc.ANCHO * escenas.escala(2);
        colocar(zona, centro.x, centro.y);
        zona.scale.set(r, r, r);
        partes.forEach(function (m) { m.material.opacity = m.userData.opacidad * w; });
        barrido.rotation.z -= c.dtm * 1.7;
        postes.rotation.z += c.dtm * 0.25;
        pulsos.forEach(function (p, k) {
          var f = (c.t * 0.45 + k / 3) % 1;
          p.position.z = f * ALTURA_ZONA * 2.4;
          p.material.opacity = (1 - f) * 0.6 * w;
        });
      };
    }

    // ---------- Marcadores de la flota (escenas 0 y 2) ----------
    function capaMarcadores() {
      var marcas = flota.vehiculos.map(function (v) {
        return { v: v, brillo: sprite(TEX_BRILLO, CIAN), aro: sprite(TEX_RETICULA, CIAN) };
      });
      return function (c) {
        var i = c.pesos[0] >= c.pesos[2] ? 0 : 2, w = c.pesos[i];
        marcas.forEach(function (m) {
          var v = m.v, seguido = v === flota.seleccionado;
          var resaltado = seguido || (i === 2 && v.dentro);
          m.aro.visible = w > 0.02;
          m.brillo.visible = m.aro.visible && resaltado;
          if (!m.aro.visible) return;
          var p = posicion(i, v);
          var tam = (i === 0 ? 11 + 28 * p.cercania : 17) * (seguido ? 1.7 + Math.sin(c.t * 6) * 0.16 : resaltado ? 1.35 : 1);
          var aviso = v.freno > 0 ? ROJO : v.impulso > 0 ? AMBAR : null;
          colocar(m.aro, p.x, p.y);
          m.aro.scale.set(tam, tam, 1);
          m.aro.material.color.setHex(aviso || (seguido ? BLANCO : CIAN));
          m.aro.material.opacity = w * (resaltado ? 1 : 0.72);
          if (!m.brillo.visible) return;
          colocar(m.brillo, p.x, p.y);
          m.brillo.scale.set(tam * 3.6, tam * 3.6, 1);
          m.brillo.material.color.setHex(aviso || CIAN);
          m.brillo.material.opacity = w * 0.8;
        });
      };
    }

    // ---------- Velocidad: estelas, agua de las ruedas y luces de freno (escenas 1 y 3) ----------
    function capaEstelas() {
      var n = ligero ? 30 : 84, estelas = [];
      // Las "de aire" (una de cada tres) solo aparecen al acelerar y salen en cualquier dirección.
      function nacer(e, r) {
        var grados = e.aire ? -200 + Math.random() * 214 : 14 + Math.random() * 118;
        e.angulo = grados * Math.PI / 180;
        e.r = r;
      }
      for (var i = 0; i < n; i++) {
        var e = { s: sprite(TEX_ESTELA, i % 3 === 1 ? AMBAR : HIELO), aire: i % 3 === 0 };
        nacer(e, Math.random() * 900);
        estelas.push(e);
      }
      return function (c) {
        var cam = delCamion(c.pesos), ver = cam.w > 0.02 && !reducido;
        var f = FOTOS[cam.i].fuga, fuga = ver ? escenas.punto(cam.i, f[0], f[1]) : null;
        var impulso = c.intensidad.impulso, marcha = Math.min(1.6, c.kmh / 70), alcance = Math.max(W, H) * 1.1;
        estelas.forEach(function (e) {
          e.s.visible = ver && (!e.aire || impulso > 0.02);
          if (!e.s.visible) return;
          e.r += c.dtm * marcha * (60 + e.r * 1.6) * (1 + impulso * 2.4);
          if (e.r > alcance) nacer(e, 20 + Math.random() * 90);
          colocar(e.s, fuga.x + Math.cos(e.angulo) * e.r, fuga.y + Math.sin(e.angulo) * e.r);
          e.s.material.rotation = -e.angulo;
          e.s.scale.set(12 + e.r * 0.16 * (1 + impulso * 2.6), 2 + e.r * 0.004 + impulso * 2.5, 1);
          e.s.material.opacity = cam.w * Math.min(1, e.r / 240) * Math.min(1, c.kmh / 40) *
            (e.aire ? impulso * 0.75 : 0.24 + impulso * 0.66);
        });
      };
    }
    function capaRuedas() {
      var n = ligero ? 45 : 130, agua = [];
      var nube = dinamica(T.Points, n, new T.PointsMaterial(ajustesLuz({ size: 22, map: TEX_SUAVE, vertexColors: true })));
      for (var i = 0; i < n; i++) agua.push({ edad: Math.random() * 0.6, vida: 0.6, x: 0, y: 0, vx: 0, vy: 0 });
      return function (c) {
        var cam = delCamion(c.pesos);
        nube.objeto.visible = cam.w > 0.02 && !reducido;
        if (!nube.objeto.visible) return;
        var ru = FOTOS[cam.i].ruedas, o = escenas.punto(cam.i, ru[0], ru[1], cam.i === 1), k = escenas.escala(cam.i);
        var frenando = c.intensidad.freno > 0.3, pos = nube.pos.array, color = nube.color.array;
        nube.objeto.material.size = (frenando ? 70 : 34) * Math.max(0.45, k);
        agua.forEach(function (g, j) {
          g.edad += c.dtm;
          if (g.edad >= g.vida) {
            g.edad = 0; g.vida = 0.4 + Math.random() * 0.6;
            g.x = (Math.random() - 0.35) * 300 * k; g.y = (Math.random() - 0.2) * 70 * k;
            g.vx = (110 + Math.random() * 380) * k; g.vy = -(10 + Math.random() * (frenando ? 190 : 75)) * k;
          }
          var luz = (1 - g.edad / g.vida) * cam.w * (frenando ? 0.3 : 0.2 * Math.min(1, c.kmh / 50));
          pos[j * 3] = o.x + g.x + g.vx * g.edad - W / 2;
          pos[j * 3 + 1] = H / 2 - (o.y + g.y + g.vy * g.edad);
          color[j * 3] = luz * (frenando ? 1 : 0.65);
          color[j * 3 + 1] = luz * 0.74;
          color[j * 3 + 2] = luz * (frenando ? 0.74 : 0.95);
        });
        nube.enviar();
      };
    }
    function capaLuces() {
      var donde = FOTOS[3].luces; // el recorte, el fondo y las fotos 02 y 05 comparten encuadre
      var luces = donde.map(function () { return { foco: sprite(TEX_BRILLO, ROJO), reflejo: sprite(TEX_SUAVE, ROJO) }; });
      return function (c) {
        var cam = delCamion(c.pesos), freno = c.intensidad.freno;
        luces.forEach(function (l, j) {
          l.foco.visible = l.reflejo.visible = cam.w > 0.02;
          if (!l.foco.visible) return;
          var p = escenas.punto(cam.i, donde[j][0], donde[j][1], cam.i === 1), k = escenas.escala(cam.i);
          var pulso = freno * (0.8 + 0.2 * Math.sin(c.t * 24 + j));
          colocar(l.foco, p.x, p.y);
          l.foco.scale.set((80 + 170 * pulso) * k, (80 + 170 * pulso) * k, 1);
          l.foco.material.opacity = cam.w * (0.34 + 0.62 * pulso);
          colocar(l.reflejo, p.x, p.y + 270 * k); // reflejo sobre el asfalto mojado
          l.reflejo.scale.set((50 + 50 * pulso) * k, 320 * k, 1);
          l.reflejo.material.opacity = cam.w * (0.18 + 0.05 * Math.sin(c.t * 9 + j * 2) + 0.38 * pulso);
        });
      };
    }

    var capas = [capaNiebla(), capaPolvo(), capaGeocerca(), capaEstelas(), capaRuedas(), capaLuces(),
      capaMarcadores(), capaSenal(), capaOndas(), capaSalpicaduras(), capaLluvia()];

    return {
      escena: escena,
      camara: camara,
      posicion: posicion,
      lluvia: function (si) { llueve = si; },
      medir: function (ancho, alto) {
        W = ancho; H = alto;
        camara.left = -W / 2; camara.right = W / 2; camara.top = H / 2; camara.bottom = -H / 2;
        camara.updateProjectionMatrix();
      },
      actualizar: function (estado) {
        pesos = estado.pesos;
        var cuadro = {
          dtm: estado.pausado ? 0 : estado.dt, t: estado.t, mx: estado.mx, kmh: estado.kmh,
          pesos: pesos, intensidad: escenas.intensidad()
        };
        capas.forEach(function (capa) { capa(cuadro); });
      },
      /** Reacción visual a una acción: 'seleccion', 'freno', 'impulso' o 'entrada'. */
      evento: function (nombre, v) {
        if (nombre === 'entrada') {
          if (pesos[2] > 0.3) { var p = posicion(2, v); onda(p.x, p.y, CIAN, 46, 1, 0.62); }
          return;
        }
        var o = origenSenal(dominante(pesos));
        if (nombre === 'seleccion') onda(o.x, o.y, CIAN, o.radio * 1.6, 1.1, o.achatado);
        if (nombre === 'impulso') onda(o.x, o.y, AMBAR, o.radio * 2, 0.9, o.achatado);
        if (nombre === 'freno') {
          onda(o.x, o.y, ROJO, o.radio * 2.8, 1.4, o.achatado);
          onda(o.x, o.y, ROJO, o.radio * 1.7, 1, o.achatado);
        }
      },
      toque: function (x, y) { onda(x, y, HIELO, 54, 0.6, 0.6); },
      /** Vehículo bajo el dedo o el ratón, o null. */
      tocar: function (x, y) {
        var i = dominante(pesos);
        if (i === 0 || i === 2) {
          var elegido = null, cerca = ligero ? 36 : 28;
          flota.vehiculos.forEach(function (v) {
            var p = posicion(i, v), d = Math.hypot(p.x - x, p.y - y);
            if (d < cerca) { cerca = d; elegido = v; }
          });
          return elegido;
        }
        var c = FOTOS[1].camion;
        var a = escenas.punto(i, c[0], c[1], i === 1), b = escenas.punto(i, c[0] + c[2], c[1] + c[3], i === 1);
        // En las escenas del camión la foto representa al vehículo seguido (la insignia lo nombra).
        return x > a.x && x < b.x && y > a.y && y < b.y ? flota.seleccionado : null;
      }
    };
  };
})();
