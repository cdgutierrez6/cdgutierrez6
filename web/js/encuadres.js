/* encuadres.js: coordenadas de cada foto, en fracción del cuadro 16:9, y la geometría que depende
   de ellas (por dónde circula un vehículo sobre la foto y si está dentro de la geocerca).
   Si se regenera una foto de web/assets, esto es lo único que hay que volver a medir. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./flota.js'));
  else (raiz.Rastro = raiz.Rastro || {}).Encuadres = fabrica(raiz.Rastro.Flota);
})(typeof self !== 'undefined' ? self : this, function (Flota) {
  'use strict';

  var ANCHO = 1920, ALTO = 1080;

  /* sujeto = lo que nunca debe quedar fuera al recortar; visible = parte mínima del ancho que se
     ve en vertical (si hace falta, la foto ocupa menos alto); alto = parte mínima de la altura que
     se ve en pantallas muy anchas (si hace falta, la foto ocupa menos ancho); fuga = punto de fuga. */
  var FOTOS = [
    { clave: 'inicio', sujeto: [0.643, 0.45], visible: 0.36, alto: 0.55, fuga: [0.643, 0.322],
      carriles: { '2.3': 0.70, '6.5': 0.855, '-2.3': 0.52, '-6.5': 0.36 } },
    { clave: 'senal', sujeto: [0.625, 0.48], visible: 0.56, alto: 0.78, fuga: [0.197, 0.575],
      camion: [0.3643, 0.1712, 0.5228, 0.6261], antena: [0.655, 0.27], ruedas: [0.575, 0.75] },
    { clave: 'geocerca', sujeto: [0.5, 0.52], visible: 0.5, alto: 0.7, zona: [0.5, 0.52, 0.17], rumbo: 20 },
    { clave: 'control', sujeto: [0.625, 0.48], visible: 0.56, alto: 0.78, fuga: [0.197, 0.575], antena: [0.655, 0.27],
      ruedas: [0.575, 0.75], luces: [[0.702, 0.644], [0.857, 0.644]] }
  ];

  var INCLINACION_ZONA = 0.9; // radianes: cuánto se acuesta el círculo de la geocerca
  var CERCANIA = 24;          // unidades de vía entre la "cámara" y el borde inferior de la foto

  /** Posición lateral: la suavizada si la hay (adelantamientos), si no la del carril. */
  function lateral(veh) { return veh.x === undefined ? veh.carril : veh.x; }

  /** Columna de la foto para una posición lateral, interpolando entre los carriles medidos. */
  function columna(carriles, x) {
    var medidos = Object.keys(carriles).map(Number).sort(function (a, b) { return a - b; });
    var i = 0;
    while (i < medidos.length - 2 && x > medidos[i + 1]) i++;
    var a = medidos[i], b = medidos[i + 1];
    return carriles[a] + (carriles[b] - carriles[a]) * (x - a) / (b - a);
  }

  /** Vehículo sobre la autopista de la foto 01: cuanto más lejos, más cerca del punto de fuga. */
  function enAutopista(veh) {
    var f = FOTOS[0], k = CERCANIA / (Flota.Z_MAX + CERCANIA - veh.z);
    return {
      u: f.fuga[0] + (columna(f.carriles, lateral(veh)) - f.fuga[0]) * k,
      v: f.fuga[1] + (1.02 - f.fuga[1]) * k,
      cercania: k
    };
  }

  /** Vehículo cruzando el patio de la foto 04, en paralelo a las líneas pintadas. */
  function enPatio(veh) {
    var f = FOTOS[2], angulo = f.rumbo * Math.PI / 180;
    var avance = ((veh.z - Flota.Z_MIN) / (Flota.Z_MAX - Flota.Z_MIN) - 0.5) * 2100;
    var lado = lateral(veh) / 6.5 * 0.13 * ALTO;
    return {
      u: (f.zona[0] * ANCHO + Math.cos(angulo) * avance - Math.sin(angulo) * lado) / ANCHO,
      v: (f.zona[1] * ALTO + Math.sin(angulo) * avance + Math.cos(angulo) * lado) / ALTO,
      cercania: 0.5
    };
  }

  /** La zona se dibuja como un círculo acostado, así que en la foto es una elipse. */
  function dentroDeZona(veh) {
    var z = FOTOS[2].zona, p = enPatio(veh), radio = z[2] * ANCHO;
    var dx = (p.u - z[0]) * ANCHO / radio;
    var dy = (p.v - z[1]) * ALTO / (radio * Math.cos(INCLINACION_ZONA));
    return dx * dx + dy * dy < 1;
  }

  return {
    ANCHO: ANCHO, ALTO: ALTO, FOTOS: FOTOS, INCLINACION_ZONA: INCLINACION_ZONA,
    enAutopista: enAutopista, enPatio: enPatio, dentroDeZona: dentroDeZona
  };
});
