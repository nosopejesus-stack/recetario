/* Cálculo de laboratorio: lectura de líneas, sub-recetas en cascada, rendimientos, alérgenos y coste.
   Funciones puras, sin pantalla ni red. Nada se supone: lo que no se puede calcular se avisa. */
(function (global) {
  'use strict';

  function normal(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  }
  function numero(t) { return Number(String(t).replace(',', '.')); }

  var UNIDADES = {
    ml: ['ml', 1], cl: ['ml', 10], l: ['ml', 1000], g: ['g', 1], gr: ['g', 1], kg: ['g', 1000],
    dash: ['dash', 1], dashes: ['dash', 1], gota: ['gota', 1], gotas: ['gota', 1], hoja: ['hoja', 1], hojas: ['hoja', 1],
    ud: ['ud', 1], unidad: ['ud', 1], unidades: ['ud', 1], carga: ['carga', 1], cargas: ['carga', 1]
  };
  var LINEA = /^(?:≈ ?)?(\d+(?:[.,]\d+)?)(?: ?[-–] ?(\d+(?:[.,]\d+)?))? ?(?:(ml|cl|l|kg|gr|g|dashes|dash|gotas|gota|hojas|hoja|unidades|unidad|ud|cargas|carga)(?![a-záéíóúñ]))?\.? +(.+)$/i;

  /** "60 ml Ron" -> {cantidad: 60, unidad: 'ml', nombre: 'Ron'}. En rangos se toma el mayor (para no quedarse corto). */
  function parsearLinea(texto) {
    var t = String(texto || '').trim();
    if (!t) return null;
    if (/:$/.test(t)) return { encabezado: true, original: t };
    var m = LINEA.exec(t);
    if (!m) return { cantidad: null, unidad: '', nombre: t, original: t };
    var u = UNIDADES[(m[3] || 'ud').toLowerCase()];
    var n = numero(m[2] || m[1]);
    return { cantidad: n * u[1], unidad: u[0], nombre: m[4].trim(), original: t, rango: !!m[2] };
  }

  /** "≈1,4 L" -> {cantidad: 1400, unidad: 'ml'}. En rangos se toma el menor (no prometer de más). */
  function parsearRinde(texto) {
    var m = /^(?:≈ ?)?(\d+(?:[.,]\d+)?)(?: ?[-–] ?\d+(?:[.,]\d+)?)? ?(ml|cl|l|kg|gr|g)(?![a-záéíóúñ])/i.exec(String(texto || '').trim());
    if (!m) return null;
    var u = UNIDADES[m[2].toLowerCase()];
    return { cantidad: numero(m[1]) * u[1], unidad: u[0] };
  }

  function claves(nombre) {
    var base = normal(nombre);
    var lista = [base, base.replace(/\([^)]*\)/g, ''), base.split(',')[0], base.split(':')[0], base.split(' · ')[0]];
    return lista.map(function (k) { return k.replace(/\s+/g, ' ').trim(); })
      .filter(function (k, i, a) { return k && a.indexOf(k) === i; });
  }

  /** datos: {recetas, ingredientes, vinculos, lotes} */
  function contexto(datos) {
    var porId = {}, insumoPorId = {}, indice = {}, vinculos = {};
    (datos.recetas || []).forEach(function (r) { porId[r.id] = r; });
    (datos.ingredientes || []).forEach(function (i) { insumoPorId[i.id] = i; });
    (datos.vinculos || []).forEach(function (v) { vinculos[v.clave] = v; });
    function apuntar(k, ref) { if (k && !indice[k]) indice[k] = ref; }
    // Las producciones mandan sobre los insumos; el nombre exacto, sobre las variantes.
    var producciones = (datos.recetas || []).filter(function (r) { return r.tipo === 'Producción' && r.estado !== 'Archivada'; });
    producciones.forEach(function (r) { apuntar(normal(r.nombre), { receta: r.id }); });
    producciones.forEach(function (r) { claves(r.nombre).forEach(function (k) { apuntar(k, { receta: r.id }); }); });
    (datos.ingredientes || []).forEach(function (i) {
      [i.nombre].concat(String(i.alias || '').split('\n')).forEach(function (n) { apuntar(normal(n), { insumo: i.id }); });
    });
    return { porId: porId, insumoPorId: insumoPorId, indice: indice, vinculos: vinculos, lotes: datos.lotes || [] };
  }

  function resolver(nombre, ctx) {
    var k = claves(nombre), i, v;
    for (i = 0; i < k.length; i++) {
      v = ctx.vinculos[k[i]];
      if (v) {
        if (v.receta_id && ctx.porId[v.receta_id]) return { receta: v.receta_id };
        if (v.ingrediente_id && ctx.insumoPorId[v.ingrediente_id]) return { insumo: v.ingrediente_id };
      }
    }
    for (i = 0; i < k.length; i++) if (ctx.indice[k[i]]) return ctx.indice[k[i]];
    return null;
  }

  /** Rendimiento vigente: el neto del último lote apuntado; si no hay, el de la ficha. */
  function rinde(receta, ctx) {
    var lotes = ctx.lotes.filter(function (l) { return l.receta_id === receta.id && Number(l.neto) > 0; })
      .sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) || Number(b.id) - Number(a.id); });
    if (lotes.length) return { cantidad: Number(lotes[0].neto), unidad: lotes[0].unidad, origen: 'lote del ' + lotes[0].fecha };
    if (Number(receta.rinde) > 0 && receta.rinde_unidad) return { cantidad: Number(receta.rinde), unidad: receta.rinde_unidad, origen: 'ficha' };
    return null;
  }

  function merma(bruto, neto) {
    bruto = Number(bruto); neto = Number(neto);
    if (!(bruto > 0) || !(neto >= 0)) return null;
    return { rendimiento: neto / bruto * 100, merma: (1 - neto / bruto) * 100 };
  }

  function lineasDe(receta) {
    return String(receta.ingredientes || '').split('\n').map(parsearLinea)
      .filter(function (l) { return l && !l.encabezado && !/^total\b/i.test(l.nombre); });
  }

  /** Escala una receta por `factor` y baja en cascada por las sub-recetas. */
  function escalar(recetaId, factor, ctx) {
    var res = { lineas: [], producciones: {}, insumos: {}, avisos: [] };
    var avisados = {};
    function avisar(t) { if (!avisados[t]) { avisados[t] = true; res.avisos.push(t); } }

    function sumarInsumo(linea, ref, cantidad) {
      var insumo = ref && ref.insumo ? ctx.insumoPorId[ref.insumo] : null;
      var nombre = insumo ? insumo.nombre : linea.nombre;
      var clave = normal(nombre) + '|' + linea.unidad;
      var x = res.insumos[clave] || (res.insumos[clave] = { nombre: nombre, unidad: linea.unidad, cantidad: 0, insumo: insumo ? insumo.id : null, sinCantidad: false });
      if (cantidad === null) x.sinCantidad = true; else x.cantidad += cantidad;
    }

    function bajar(receta, f, camino) {
      lineasDe(receta).forEach(function (linea) {
        var ref = resolver(linea.nombre, ctx);
        var cantidad = linea.cantidad === null ? null : linea.cantidad * f;
        if (!camino.length) res.lineas.push({ nombre: linea.nombre, cantidad: cantidad, unidad: linea.unidad, ref: ref, original: linea.original });
        if (linea.rango) avisar('«' + linea.nombre + '» viene como rango: se calcula con la cifra mayor.');
        if (!ref || !ref.receta) { sumarInsumo(linea, ref, cantidad); return; }

        var sub = ctx.porId[ref.receta];
        if (sub.id === receta.id || camino.indexOf(sub.id) >= 0) { avisar('Bucle: «' + sub.nombre + '» se contiene a sí misma. Revise sus ingredientes.'); return; }
        var p = res.producciones[sub.id] || (res.producciones[sub.id] = { id: sub.id, nombre: sub.nombre, necesario: {}, tandas: null, rinde: rinde(sub, ctx), nivel: camino.length + 1, usadaPor: [] });
        if (p.usadaPor.indexOf(receta.id) < 0) p.usadaPor.push(receta.id);
        p.nivel = Math.max(p.nivel, camino.length + 1);
        if (cantidad === null) { avisar('«' + sub.nombre + '» no tiene cantidad en «' + receta.nombre + '».'); return; }
        p.necesario[linea.unidad] = (p.necesario[linea.unidad] || 0) + cantidad;
        if (!p.rinde) { avisar('«' + sub.nombre + '» no tiene rendimiento apuntado: sus ingredientes no entran en el total.'); return; }
        if (p.rinde.unidad !== linea.unidad) {
          avisar('«' + sub.nombre + '» rinde en ' + p.rinde.unidad + ' y se pide en ' + linea.unidad + ': no se convierte sin la densidad.');
          return;
        }
        var ff = cantidad / p.rinde.cantidad;
        p.tandas = (p.tandas || 0) + ff;
        bajar(sub, ff, camino.concat(receta.id));
      });
    }

    var raiz = ctx.porId[recetaId];
    if (!raiz) return res;
    bajar(raiz, factor, []);
    res.producciones = Object.keys(res.producciones).map(function (k) { return res.producciones[k]; })
      .sort(function (a, b) { return b.nivel - a.nivel || a.nombre.localeCompare(b.nombre, 'es'); });
    res.insumos = Object.keys(res.insumos).map(function (k) { return res.insumos[k]; })
      .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    return res;
  }

  /** Coste de los insumos. Si falta algún precio no se da un total que parezca completo. */
  function coste(insumos, ctx) {
    var suma = 0, faltan = [], con = 0;
    insumos.forEach(function (x) {
      var i = x.insumo ? ctx.insumoPorId[x.insumo] : null;
      if (i && Number(i.precio) > 0 && Number(i.envase) > 0 && i.unidad === x.unidad && !x.sinCantidad) {
        var aprovechado = 1 - Math.min(Math.max(Number(i.merma) || 0, 0), 99) / 100;
        suma += x.cantidad / Number(i.envase) * Number(i.precio) / aprovechado;
        con++;
      } else faltan.push(x.nombre);
    });
    return { suma: suma, con: con, faltan: faltan, completo: con > 0 && !faltan.length };
  }

  var ALERGENOS = [['Gluten', /\bgluten\b|\btrigo\b|\bcebada\b|\bcenteno\b/], ['Crustáceos', /crustace/], ['Huevo', /\bhuevos?\b|albumina/],
    ['Pescado', /\bpescado\b|anchoa/], ['Cacahuete', /cacahuet/], ['Soja', /\bsoja\b/], ['Leche', /\bleche\b|lactos|lacteo|mascarpone|\bnata\b|yogur/],
    ['Frutos de cáscara', /frutos de cascara|frutos secos|almendra|avellana|\bnuez de\b|nueces|pistacho|anacardo/], ['Apio', /\bapio\b/],
    ['Mostaza', /mostaza/], ['Sésamo', /sesamo/], ['Sulfitos', /sulfitos/], ['Altramuces', /altramu/], ['Moluscos', /molusco/]];

  /** Alérgenos declarados en un campo de texto. La nuez moscada no es fruto de cáscara. */
  function detectar(texto) {
    var t = normal(texto).replace(/\([^)]*mirar[^)]*\)/g, '').replace(/ninguno declarado/g, '');
    return ALERGENOS.filter(function (a) { return a[1].test(t); }).map(function (a) { return a[0]; });
  }

  /** Alérgenos propios y heredados de sub-recetas e insumos. */
  function alergenos(recetaId, ctx) {
    var raiz = ctx.porId[recetaId];
    var propios = detectar(raiz.alergenos), heredados = {}, revisar = [];
    function nota(r) { if (/mirar/i.test(r.alergenos || '') && revisar.indexOf(r.nombre) < 0) revisar.push(r.nombre); }
    function bajar(receta, vistos) {
      // También lo que solo va en la botella de prebatch.
      lineasDe(receta).concat(lineasDe({ ingredientes: receta.botella })).forEach(function (linea) {
        var ref = resolver(linea.nombre, ctx);
        if (!ref) return;
        if (ref.insumo) {
          var i = ctx.insumoPorId[ref.insumo];
          detectar(i.alergenos).forEach(function (a) { if (!heredados[a]) heredados[a] = i.nombre; });
          return;
        }
        if (vistos.indexOf(ref.receta) >= 0) return;
        var sub = ctx.porId[ref.receta];
        detectar(sub.alergenos).forEach(function (a) { if (!heredados[a]) heredados[a] = sub.nombre; });
        nota(sub);
        bajar(sub, vistos.concat(sub.id));
      });
    }
    nota(raiz);
    bajar(raiz, [raiz.id]);
    return {
      propios: propios,
      faltan: Object.keys(heredados).filter(function (a) { return propios.indexOf(a) < 0; }).map(function (a) { return { alergeno: a, de: heredados[a] }; }),
      revisar: revisar
    };
  }

  function bonito(cantidad, unidad) {
    if (cantidad === null || cantidad === undefined) return '';
    var u = unidad, n = cantidad;
    if (u === 'ml' && n >= 1000) { n /= 1000; u = 'L'; } else if (u === 'g' && n >= 1000) { n /= 1000; u = 'kg'; }
    var d = n >= 100 ? 0 : n >= 10 ? 1 : 2;
    var texto = String(Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).replace('.', ',');
    return texto + ' ' + u;
  }

  // ---------- Calculadoras ----------
  /** Dilución estimada según técnica (a = grado de la mezcla en tanto por uno). Fórmulas de Dave Arnold
      (Liquid Intelligence), escritas de memoria: son una estimación y manda lo que se mida. */
  function dilucionEstimada(metodo, a) {
    if (metodo === 'agitado') return -1.571 * a * a + 1.742 * a + 0.203;
    if (metodo === 'removido') return -1.21 * a * a + 1.246 * a + 0.145;
    return 0;
  }

  /** lineas: [{ml, abv, azucar, acido}] (abv % vol, azúcar y ácido en g por 100 ml). null = desconocido. */
  function mezcla(lineas, metodo, dilucionPct) {
    var usadas = lineas.filter(function (l) { return Number(l.ml) > 0; });
    if (!usadas.length) return null;
    var vol = 0;
    usadas.forEach(function (l) { vol += Number(l.ml); });
    function total(c) {
      var s = 0;
      for (var i = 0; i < usadas.length; i++) {
        var v = usadas[i][c];
        if (v === null || v === undefined || v === '' || !isFinite(Number(v))) return null;
        s += Number(usadas[i].ml) * Number(v) / 100;
      }
      return s;
    }
    var alcohol = total('abv'), azucar = total('azucar'), acido = total('acido');
    var propia = dilucionPct !== null && dilucionPct !== undefined && dilucionPct !== '';
    var d = propia ? Number(dilucionPct) / 100
      : (metodo === 'agitado' || metodo === 'removido') ? (alcohol === null ? null : dilucionEstimada(metodo, alcohol / vol)) : 0;
    if (d === null) return { volumenInicial: vol, volumenFinal: null, dilucion: null, abv: null, azucar: null, acido: null };
    var fin = vol * (1 + d);
    return {
      volumenInicial: vol, volumenFinal: fin, dilucion: d * 100,
      abv: alcohol === null ? null : alcohol / fin * 100,
      azucar: azucar === null ? null : azucar / fin * 100,
      acido: acido === null ? null : acido / fin * 100
    };
  }

  /** Gramos de ácido para llevar `ml` de un % a otro (peso/volumen). */
  function ajustarAcido(ml, actual, objetivo) {
    if (!(ml > 0) || !(actual >= 0) || !(objetivo >= actual)) return null;
    return ml * (objetivo - actual) / 100;
  }
  /** Azúcar para añadir a `agua` gramos y dejar un almíbar de `brix`. */
  function azucarParaBrix(agua, brix) { return agua > 0 && brix >= 0 && brix < 100 ? agua * brix / (100 - brix) : null; }
  /** Lo que hay que añadir a `masa` gramos a `actual` Brix para llegar a `objetivo`. */
  function corregirBrix(masa, actual, objetivo) {
    if (!(masa > 0) || !(actual >= 0 && actual < 100) || !(objetivo > 0 && objetivo < 100)) return null;
    if (objetivo >= actual) return { azucar: masa * (objetivo - actual) / (100 - objetivo), agua: 0 };
    return { azucar: 0, agua: masa * (actual - objetivo) / objetivo };
  }
  /** Gramos de agar, xantana, lecitina... a un porcentaje sobre el peso del líquido. */
  function hidrocoloide(masa, porcentaje) { return masa > 0 && porcentaje >= 0 ? masa * porcentaje / 100 : null; }

  // ---------- Planificación hacia atrás ----------
  /** pedidos: [{id, copas}] · servicio: Date. Devuelve cuándo empezar cada producción. */
  function planificar(pedidos, servicio, ctx) {
    var nodos = {}, avisos = [];
    pedidos.forEach(function (p) {
      var res = escalar(p.id, p.copas, ctx);
      res.avisos.forEach(function (a) { if (avisos.indexOf(a) < 0) avisos.push(a); });
      res.producciones.forEach(function (x) {
        var n = nodos[x.id] || (nodos[x.id] = { id: x.id, nombre: x.nombre, necesario: {}, tandas: 0, usadaPor: {} });
        Object.keys(x.necesario).forEach(function (u) { n.necesario[u] = (n.necesario[u] || 0) + x.necesario[u]; });
        n.tandas += x.tandas || 0;
        x.usadaPor.forEach(function (id) { n.usadaPor[id] = true; });
      });
    });
    var fin = servicio.getTime(), inicio = {}, visitando = {};
    function empieza(id) {
      if (inicio[id] !== undefined) return inicio[id];
      if (visitando[id]) return fin;
      visitando[id] = true;
      var n = nodos[id], receta = ctx.porId[id], limite = fin;
      Object.keys(n.usadaPor).forEach(function (padre) { if (nodos[padre]) limite = Math.min(limite, empieza(padre)); });
      var trabajo = Number(receta.trabajo_min) || 0, espera = Number(receta.espera_min) || 0;
      n.terminar = new Date(limite);
      n.empezar = new Date(limite - (trabajo + espera) * 60000);
      n.trabajo = trabajo; n.espera = espera; n.sinTiempo = !trabajo && !espera;
      inicio[id] = n.empezar.getTime();
      return inicio[id];
    }
    Object.keys(nodos).forEach(empieza);
    var pasos = Object.keys(nodos).map(function (k) { return nodos[k]; })
      .sort(function (a, b) { return a.empezar - b.empezar || a.terminar - b.terminar || a.nombre.localeCompare(b.nombre, 'es'); });
    return { pasos: pasos, avisos: avisos };
  }

  var api = {
    dilucionEstimada: dilucionEstimada, mezcla: mezcla, ajustarAcido: ajustarAcido, azucarParaBrix: azucarParaBrix,
    corregirBrix: corregirBrix, hidrocoloide: hidrocoloide, planificar: planificar,
    normal: normal, parsearLinea: parsearLinea, parsearRinde: parsearRinde, claves: claves, contexto: contexto, resolver: resolver,
    rinde: rinde, merma: merma, escalar: escalar, coste: coste, detectar: detectar, alergenos: alergenos, bonito: bonito
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.calculo = api;
})(typeof window !== 'undefined' ? window : this);
