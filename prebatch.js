/* Prebatch de 750 ml de cada coctel y como se monta con el. Lo fresco, el gas y lo solido entran al servir. */
(function (global) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var C = node ? require('./calculo.js') : global.calculo;
  var B = node ? require('./balance.js') : global.balance;

  var BOTELLA = 750;
  var GAS = /\bsoda\b|tonica|\bcola\b|ginger (beer|ale)|champan|prosecco|espumoso|\bcava\b|refresco/;
  var FRESCO = /zumo|tabasco|pure|clara|yema|huevo|\bnata\b|\bleche\b|crema de coco|cafe|espresso|menta fresca|albahaca|hierbabuena|\bfruta\b|rodaja|physalis|espuma|gastrique|glaseado|salsa|esferificacion|hielo/;
  // Una botella de licor o de destilado va dentro aunque su nombre lleve «cafe» o «fruta».
  var ESTABLE = /^(licor|sirope|cordial|crema de (cacao|cassis|menta|violet|mure)|creme|vodka|ron|ginebra|tequila|mezcal|whisk|bourbon|cognac|conac|brandy|pisco|verm)/;
  var ML = { dash: 0.8, dashes: 0.8, gota: 0.05, gotas: 0.05, cucharilla: 5, cucharillas: 5, cucharadita: 5, cucharada: 15, cucharadas: 15, ml: 1, cl: 10 };

  function leer(linea) {
    var t = String(linea || '').trim();
    if (!t || /:$/.test(t)) return null;
    var m = /^(?:≈ ?)?(\d+(?:[.,]\d+)?)(?: ?[-–\/] ?(\d+(?:[.,]\d+)?))? ?(ml|cl|dashes|dash|gotas|gota|cucharillas|cucharilla|cucharadita|cucharadas|cucharada)(?![a-záéíóúñ])\s*(.+)$/i.exec(t);
    if (!m) return { linea: t, ml: null, nombre: t };
    return { linea: t, ml: Number((m[2] || m[1]).replace(',', '.')) * ML[m[3].toLowerCase()], nombre: m[4].trim(), unidad: m[3].toLowerCase() };
  }

  function bonito(n) { return String(Math.round(n * 10) / 10).replace('.', ','); }

  /** Reparte 750 ml en proporcion; redondea a 5 ml (1 ml en lo pequeno) y el resto va al mayor. */
  function repartir(lineas, porCopa) {
    var out = lineas.map(function (x) {
      var v = x.ml * BOTELLA / porCopa, paso = v < 20 ? 1 : 5;
      return { nombre: x.nombre, ml: Math.max(paso, Math.round(v / paso) * paso) };
    });
    var suma = out.reduce(function (a, x) { return a + x.ml; }, 0);
    var mayor = out.reduce(function (a, x) { return x.ml > a.ml ? x : a; }, out[0]);
    mayor.ml += BOTELLA - suma;
    return out;
  }

  /** Lo que va flotado o por encima al final no puede ir dentro de la botella. */
  function flotado(r, nombre) {
    var n = C.normal(nombre), pasos = C.normal(r.pasos), notas = String(r.notas || '').split('\n').map(C.normal);
    if (notas.some(function (l) { var m = /^(.+?): flotad/.exec(l); return m && n.indexOf(m[1].split(' (')[0]) >= 0; })) return true;
    var m = /(?:flotar|verter) (?:el |la )?(.+?) (?:por encima|sobre)/.exec(pasos);
    return !!m && m[1].split(' ').some(function (w) { return w.length > 3 && ['bebida', 'fria'].indexOf(w) < 0 && n.indexOf(w) >= 0; });
  }

  function montaje(r, porCopa, alServir, gas, arriba, enjuagues) {
    var tec = B.balance(r) ? B.balance(r).tecnica : 'directo';
    var texto = C.normal([r.tecnica, r.pasos].join(' '));
    var extra = alServir.length ? ' y añadir ' + alServir.join(', ') : '';
    var botella = bonito(porCopa) + ' ml de la botella';
    var pasos = [];
    if (enjuagues && enjuagues.length) pasos.push('Enfriar la copa y enjuagarla con ' + enjuagues.join(', ') + ' y desechar lo que sobre.');
    var terron = alServir.some(function (x) { return /terron|terrón|azucar|azúcar/.test(x); });
    if (terron) { pasos.push('Poner el azúcar donde vaya a mezclar, mojarlo con un poco de la mezcla y deshacerlo.'); extra = (function (resto) { return resto.length ? ' y añadir ' + resto.join(', ') : ''; })(alServir.filter(function (x) { return !/terr[oó]n|az[uú]car/.test(x); })); }
    else if (/machac|majar|muddle/.test(texto)) pasos.push('Machacar primero la fruta o las hierbas, como en el montaje normal.');
    if (/licu|batidora/.test(texto)) {
      pasos.push('Poner en la batidora ' + botella + extra + '.', 'Añadir hielo picado y triturar.', 'Servir en el vaso.');
    } else if (tec === 'agitado') {
      pasos.push('Enfriar la copa o el vaso.', 'Poner en la coctelera ' + botella + extra + '.');
      if (/clara|yema|huevo/.test(C.normal(r.ingredientes))) pasos.push('Agitar primero sin hielo para montar el huevo.');
      pasos.push('Agitar con hielo.', /doble|fino/.test(texto) ? 'Doble colado.' : 'Colar.');
    } else if (tec === 'removido') {
      pasos.push('Enfriar la copa o el vaso.', 'Poner en el vaso mezclador ' + botella + extra + '.', 'Remover con hielo hasta que esté bien frío.', 'Colar.');
    } else {
      pasos.push('Llenar el vaso con hielo.', 'Verter ' + botella + extra + '.', 'Remover una vez.');
    }
    if (arriba && arriba.length) pasos.push('Al final, por encima y sin remover: ' + arriba.join(', ') + '.');
    if (gas.length) pasos.push('Completar con ' + gas.join(', ') + ' e integrar con un solo movimiento.');
    if (r.garnish && !/^(sin|ningun)/i.test(r.garnish.trim())) pasos.push('Terminar con: ' + r.garnish.charAt(0).toLowerCase() + r.garnish.slice(1) + '.');
    if (enjuagues && enjuagues.length) pasos = pasos.filter(function (x) { return x !== 'Enfriar la copa o el vaso.'; });
    return pasos;
  }

  /** Devuelve {tipo, ...} para un coctel; `produccion(nombre)` busca una elaboracion por su nombre. */
  function prebatch(r, produccion) {
    if (r.tipo !== 'Cóctel' && r.tipo !== 'Propuesta') return null;
    if (String(r.botella || '').trim()) return null; // ya tiene su botella escrita
    var lineas = String(r.ingredientes || '').split('\n').map(leer).filter(Boolean);

    // 1. El coctel ya se monta con un prebatch propio: se da ese prebatch a 750 ml.
    for (var i = 0; i < lineas.length; i++) {
      if (!/prebatch|premix|^base /i.test(lineas[i].nombre) || !produccion) continue;
      var p = produccion(lineas[i].nombre);
      if (!p) continue;
      var partes = String(p.ingredientes || '').split('\n').map(leer).filter(function (x) { return x && x.ml; });
      var total = partes.reduce(function (a, x) { return a + x.ml; }, 0);
      if (!total || !lineas[i].ml) continue;
      return { tipo: 'propio', nombre: p.nombre, lineas: repartir(partes, total), porCopa: lineas[i].ml,
        copas: Math.floor(BOTELLA / lineas[i].ml), sobran: BOTELLA % lineas[i].ml };
    }

    var dentro = [], alServir = [], gas = [], arriba = [], enjuagues = [];
    lineas.forEach(function (x) {
      var n = C.normal(x.nombre);
      if (/garnish|decorar|para el borde/.test(n)) return;
      if (GAS.test(n)) { gas.push(x.ml ? bonito(x.ml) + ' ml de ' + x.nombre.toLowerCase() : x.nombre.toLowerCase()); return; }
      if (x.ml !== null && flotado(r, x.nombre)) { arriba.push(x.linea.toLowerCase()); return; }
      var enjuague = /absenta|pernod/.test(n) && /(aclar|enjuag|impregn)[^.]*absenta|absenta[^.]*(aclar|impregn|enjuag)/.test(C.normal([r.pasos, r.notas].join('. ')));
      if (enjuague) { enjuagues.push(x.linea.toLowerCase()); return; }
      if (x.ml === null || (FRESCO.test(n) && !ESTABLE.test(n))) { alServir.push(x.linea.toLowerCase()); return; }
      dentro.push(x);
    });
    if (dentro.length < 2) {
      return { tipo: 'no', motivo: dentro.length ? 'En la botella solo iría ' + dentro[0].nombre.toLowerCase() + ': se sirve directamente de su botella.'
        : 'Todo se añade al momento: no hay nada que dejar mezclado.' };
    }
    var porCopa = Math.round(dentro.reduce(function (a, x) { return a + x.ml; }, 0) * 10) / 10;
    if (porCopa < 30) return { tipo: 'no', motivo: 'Por copa en la botella irían menos de 30 ml: es más rápido servirlo al momento.' };
    var copas = Math.floor(BOTELLA / porCopa);
    var junto = C.normal(dentro.map(function (x) { return x.nombre; }).join(' '));
    return {
      tipo: 'calculado', lineas: repartir(dentro, porCopa), porCopa: porCopa, copas: copas, sobran: Math.round(BOTELLA - copas * porCopa),
      alServir: enjuagues.concat(alServir, arriba), gas: gas,
      guardar: /vermu|vermout|jerez|oporto|vino|lillet|sirope|cordial|miel|orgeat|granadina|crema/.test(junto)
        ? 'En nevera, con nombre, fecha y alérgenos.' : 'Con nombre, fecha y alérgenos; en nevera o botellero.',
      pasos: montaje(r, porCopa, alServir, gas, arriba, enjuagues)
    };
  }

  var api = { prebatch: prebatch, BOTELLA: BOTELLA };
  if (node) module.exports = api; else global.prebatch = api;
})(typeof window === 'undefined' ? this : window);
