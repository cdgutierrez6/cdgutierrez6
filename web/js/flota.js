/* flota.js: modelo de la flota (datos y simulación). Sin DOM ni WebGL: lo usan las tres vistas
   (fotos, efectos y mapa 3D) y se puede probar en Node. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else (raiz.Rastro = raiz.Rastro || {}).Flota = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var Z_MIN = -440, Z_MAX = 40;
  var CARRILES = [6.5, -2.3, -6.5, 2.3];
  var COLORES = [0x3d6fb4, 0xd9e2ef, 0x8a5cc2, 0x2f9c8f, 0xc77b30, 0x6b7f99];
  var COLOR_PRIMERO = 0xe8902a;
  var DURACION_FRENO = 2.6, DURACION_IMPULSO = 3.2, FACTOR_IMPULSO = 2.4;
  var AVANCE_POR_KMH = 0.17; // unidades de vía por segundo y por km/h
  var SILENCIO_ENTRE_AVISOS = 2.4; // para que la geocerca no inunde el registro
  var LARGO_CARRO = 3.6, LARGO_CAMION = 13.6; // lo que ocupa cada uno en la vía, en unidades
  var HUECO_MINIMO = 0.6, HUECO_DE_REACCION = 9;
  var CARRIL_HERMANO = { '2.3': 6.5, '6.5': 2.3, '-2.3': -6.5, '-6.5': -2.3 }; // mismo sentido
  var PAUSA_ENTRE_CAMBIOS = 3;

  /** Cuánto va `o` por delante de `v` en su sentido de marcha (la vía es circular). */
  function adelante(v, o) {
    var vuelta = Z_MAX - Z_MIN;
    return ((((o.z - v.z) * v.sentido) % vuelta) + vuelta) % vuelta;
  }
  /** Espacio libre entre la trompa de `v` y la cola de `o`. */
  function hueco(v, o) { return adelante(v, o) - (v.largo + o.largo) / 2; }

  function elDeAdelante(lista, v) {
    var mejor = null, distancia = Infinity;
    lista.forEach(function (o) {
      if (o === v || o.carril !== v.carril) return;
      var d = adelante(v, o);
      if (d < distancia) { distancia = d; mejor = o; }
    });
    return mejor;
  }

  function carrilLibre(lista, v, carril) {
    return lista.every(function (o) {
      if (o === v || o.carril !== carril) return true;
      var medio = (v.largo + o.largo) / 2;
      return adelante(v, o) > medio + HUECO_DE_REACCION && adelante(o, v) > medio + 4;
    });
  }

  function generador(semilla) {
    var s = semilla;
    return function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
  }

  function vehiculo(indice, carril, z, camion, color, rnd) {
    var crucero = camion ? 58 + rnd() * 10 : 55 + rnd() * 30;
    return {
      indice: indice, id: 'RST-' + (101 + indice), carril: carril,
      sentido: carril > 0 ? -1 : 1, // carril derecho se aleja, izquierdo viene de frente
      z: z, camion: camion, color: color, crucero: crucero, kmh: crucero,
      x: carril, // posición lateral dibujada: sigue a `carril` con suavidad al adelantar
      largo: camion ? LARGO_CAMION : LARGO_CARRO, cambio: 0,
      freno: 0, impulso: 0, dentro: false
    };
  }

  function crear(total, semilla) {
    var rnd = generador(semilla || 7);
    var lista = [vehiculo(0, 2.3, -8, true, COLOR_PRIMERO, rnd)];
    for (var k = 1; k < total; k++) {
      var z = Z_MAX - ((k + rnd() * 0.5) / total) * (Z_MAX - Z_MIN);
      lista.push(vehiculo(k, CARRILES[k % 4], z, k % 7 === 0, COLORES[k % COLORES.length], rnd));
    }

    var reloj = 0, ultimoAviso = -10;
    var flota = {
      vehiculos: lista,
      seleccionado: lista[0],
      pausado: false,
      seleccionar: function (v) { flota.seleccionado = v; return v; },
      siguiente: function () {
        return flota.seleccionar(lista[(lista.indexOf(flota.seleccionado) + 1) % lista.length]);
      },
      alternarPausa: function () { flota.pausado = !flota.pausado; return flota.pausado; },
      frenar: function () {
        var v = flota.seleccionado;
        flota.pausado = false; v.freno = DURACION_FRENO; v.impulso = 0;
        return v;
      },
      acelerar: function () {
        var v = flota.seleccionado;
        flota.pausado = false; v.impulso = DURACION_IMPULSO; v.freno = 0;
        return v;
      },
      estado: function (v) {
        if (flota.pausado) return 'En pausa';
        return v.freno > 0 ? 'Frenando' : v.impulso > 0 ? 'Acelerando' : 'En ruta';
      },
      /** Avanza la simulación y devuelve eventos. `estaDentro(v)` lo decide la vista activa,
          porque cada vista dibuja su propia geocerca. */
      avanzar: function (dt, estaDentro) {
        var paso = flota.pausado ? 0 : dt, eventos = [];
        reloj += paso;
        lista.forEach(function (v) {
          var meta = v.crucero;
          if (v.freno > 0) { v.freno -= paso; meta = 0; }
          if (v.impulso > 0) { v.impulso -= paso; meta = v.crucero * FACTOR_IMPULSO; }
          v.cambio = Math.max(0, v.cambio - paso);
          // Si alcanza al de adelante: adelanta por el carril hermano y, si está ocupado, se acomoda.
          var frente = paso ? elDeAdelante(lista, v) : null;
          if (frente && hueco(v, frente) < HUECO_DE_REACCION && meta > frente.kmh) {
            var otro = CARRIL_HERMANO[v.carril];
            if (!v.camion && v.cambio === 0 && carrilLibre(lista, v, otro)) {
              v.carril = otro;
              v.cambio = PAUSA_ENTRE_CAMBIOS;
              frente = elDeAdelante(lista, v);
            } else meta = frente.kmh * 0.97;
          }
          v.kmh += (meta - v.kmh) * Math.min(1, paso * (v.freno > 0 ? 3.4 : 1.8));
          v.z += v.sentido * v.kmh * AVANCE_POR_KMH * paso;
          if (frente && paso && hueco(v, frente) < HUECO_MINIMO) {
            v.z = frente.z - v.sentido * ((v.largo + frente.largo) / 2 + HUECO_MINIMO);
            v.kmh = Math.min(v.kmh, frente.kmh);
          }
          v.x += (v.carril - v.x) * Math.min(1, paso * 2.2);
          if (v.z < Z_MIN) { v.z = Z_MAX; eventos.push({ tipo: 'vuelta', v: v }); }
          else if (v.z > Z_MAX) { v.z = Z_MIN; eventos.push({ tipo: 'vuelta', v: v }); }
          var dentro = estaDentro ? !!estaDentro(v) : false;
          if (dentro && !v.dentro && reloj - ultimoAviso > SILENCIO_ENTRE_AVISOS) {
            ultimoAviso = reloj;
            eventos.push({ tipo: 'entrada', v: v });
          }
          v.dentro = dentro;
        });
        return eventos;
      }
    };
    return flota;
  }

  return { crear: crear, Z_MIN: Z_MIN, Z_MAX: Z_MAX, hueco: hueco };
});
