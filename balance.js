/* Balance de cada coctel: volumen, dilucion, grado, azucar, acidez y perfil de sabor. Todo es estimado. */
(function (global) {
  'use strict';
  var C = typeof module !== 'undefined' && module.exports ? require('./calculo.js') : global.calculo;

  // [patron, grado % vol, azucar g/100 ml, acido g/100 ml, rasgos]. El orden manda: lo concreto antes que lo general.
  var TABLA = [
    // Zumos, purés y ácidos
    ['zumo de lima clarificado|zumo de lima persica|zumo de (lima|limon)|supasawa', 0, 1.6, 6, 'cítrico'],
    ['zumo de naranja clarificado y acid', 0, 10, 5, 'cítrico'], ['zumo de naranja', 0, 10, 0.9, 'cítrico frutal'],
    ['zumo de pomelo', 0, 9, 2, 'cítrico'], ['zumo de pina', 0, 12, 0.8, 'frutal'], ['arandano', 0, 12, 1, 'frutal'],
    ['zumo de tomate|agua de tomate', 0, 3, 0.4, 'salino vegetal'], ['aguaymanto', 0, 11, 3, 'frutal'],
    ['pure de maracuya|zumo de fruta de la pasion', 0, 13, 3.5, 'frutal'], ['pure de melocoton', 0, 12, 0.6, 'frutal'],
    ['paragon rue berry', 0, 30, 5, 'frutal floral'], ['paragon palo santo', 0, 30, 3, 'amaderado'],
    // Siropes y dulces
    ['fake tabaco', 9.5, 75, 0, 'cacao ahumado especiado'], ['sirope de panela 1:1', 0, 64, 0, 'caramelo'], ['sirope de panela', 0, 36, 0, 'caramelo'],
    ['miel chancaca', 0, 64, 0, 'especiado'], ['mix miel persic', 0, 34, 3, 'cítrico especiado'], ['sirope de miel|mezcla de miel|miel y shiso', 0, 55, 0, 'miel'],
    ['^miel', 0, 115, 0, 'miel'], ['(sirope|nectar) de agave|agave oxefruit', 0, 95, 0, ''], ['jengibre.*sirope|sirope de jengibre', 0, 57, 0, 'picante'],
    ['nuez moscada y cardamomo', 0, 62, 0, 'especiado'], ['cordial de (pimienta de )?sichuan', 0, 70, 0.9, 'picante cítrico'],
    ['cordial', 0, 45, 4, 'cítrico'], ['donn.s mix', 0, 30, 2, 'cítrico especiado'], ['granadina', 0, 60, 0.3, 'frutal'],
    ['orgeat', 0, 62, 0, 'frutos secos'], ['falernum', 11, 60, 0, 'especiado'], ['demerara \\(', 0, 61.5, 0, 'caramelo'],
    ['sirope (de azucar|simple|t\\.?p\\.?t|de maiz|de miso|de pandan|de zapallo|de pimiento|de frambuesa|de maracuya|de coco|de litchi)|^t\\.?p\\.?t', 0, 61.5, 0, ''],
    ['crema de coco', 0, 45, 0, 'cremoso'],
    // Preparaciones con base propia: antes que los generales
    ['mezcla de albaricoque y fino', 16.8, 6, 0.4, 'frutal'], ['bourbon lavado', 30, 8, 0, 'caramelo cremoso'],
    ['tintura de cebada', 40, 0, 0, 'tostado'], ['eau.de.vie', 40, 0, 0, 'frutal'],['sirope de amarena', 0, 61.5, 0, 'frutal'],
    // Licores
    ['triple sec|cointreau', 40, 25, 0, 'cítrico'], ['curacao', 30, 28, 0, 'cítrico'], ['grand marnier', 40, 24, 0, 'cítrico'],
    ['marrasquino|maraschino', 32, 35, 0, 'frutal'], ['amaretto', 28, 28, 0, 'frutos secos'], ['benedictine', 40, 32, 0, 'herbal miel'],
    ['chartreuse verde', 55, 25, 0, 'herbal'], ['chartreuse', 43, 31, 0, 'herbal miel'], ['drambuie', 40, 33, 0, 'miel especiado'],
    ['cacao', 24, 35, 0, 'cacao'], ['crema de menta', 24, 45, 0, 'herbal'], ['mure|licor de mora|cassis', 17, 42, 0.5, 'frutal'],
    ['violette', 20, 35, 0, 'floral'], ['albaricoque', 24, 30, 0, 'frutal'], ['licor de melocoton', 18, 28, 0, 'frutal'],
    ['licor de maracuya', 17, 30, 0.5, 'frutal'], ['licor de cereza|cherry', 24, 30, 0, 'frutal'], ['licor de frambuesa|chambord', 16.5, 35, 0, 'frutal'],
    ['kahlua|licor de cafe', 20, 40, 0, 'café'], ['tia maria', 20, 30, 0, 'café'], ['frangelico', 20, 40, 0, 'frutos secos'],
    ['pimienta de jamaica', 22, 30, 0, 'especiado'], ['ancho reyes', 40, 28, 0, 'picante'], ['nixta', 30, 30, 0, 'maíz'],
    // Amargos, vermuts y vinos
    ['campari', 25, 24, 0, 'amargo cítrico'], ['aperol', 11, 25, 0, 'amargo cítrico'], ['cynar', 16.5, 20, 0, 'amargo'],
    ['fernet', 39, 8, 0, 'amargo herbal'], ['nonino', 35, 22, 0, 'amargo'],
    ['verm(o)?ut(h)? (rojo|martini rosato)|verm(o)?ut(h)? martini|avelino|verm(o)?ut(h)? rosado', 15.5, 15, 0.6, 'herbal amargo'],
    ['verm(o)?ut(h)? (seco|noilly)', 18, 3, 0.6, 'herbal'], ['verm(o)?ut(h)?', 15, 14, 0.6, 'herbal'], ['martini floreale', 0, 9, 0.4, 'herbal'],
    ['lillet', 17, 10, 0.6, 'cítrico'], ['amontillado|palo cortado|don zoilo', 18.5, 1.5, 0.5, 'frutos secos'], ['manzanilla la guita', 15, 0, 0.5, 'salino'],
    ['oporto', 20, 10, 0.5, 'frutal'], ['vino tinto', 13.5, 0.3, 0.6, 'frutal'], ['vino blanco', 12, 0.4, 0.6, ''],
    ['champan|prosecco|espumoso|cava', 12, 1.2, 0.6, ''],
    // Refrescos, lácteos y otros líquidos
    ['ginger (beer|ale)', 0, 9, 0.2, 'picante'], ['cola', 0, 10.6, 0.1, ''], ['tonica', 0, 9, 0.2, 'amargo'], ['soda de pomelo', 0, 8, 0.4, 'cítrico'],
    ['^soda|^agua( mineral)?$|^agua \\(|agua de azahar|agua de aloe|chicha', 0, 0, 0, ''], ['agua de (choclo|miso|pimiento|zapallo)', 0, 3, 0, 'vegetal'],
    ['base milk washed|milk wash', 0, 2, 3, 'cremoso cítrico'], ['bano tres leches', 0, 15, 0, 'cremoso'], ['nata', 0, 3, 0, 'cremoso'],
    ['clara|yema', 0, 0, 0, 'cremoso'], ['cafe', 0, 0, 0, 'café'], ['jugo de cana', 0, 18, 0, ''], ['worcestershire|tabasco', 0, 5, 2, 'salino picante'],
    // Bitters y tinturas
    ['angostura|peychaud|bitter(s)?( aromatico| de| \\(|$)', 44, 4, 0, 'amargo especiado'], ['tintura', 40, 0, 0, 'picante'],
    ['extracto de vainilla|vainilla concentrada', 35, 10, 0, 'vainilla'],
    // Destilados
    ['(tanqueray|ginebra).{0,3}0[.,]0|tanqueray 0', 0, 0, 0, ''], ['absenta|pernod', 60, 2, 0, 'anisado'],
    ['overproof', 63, 0, 0, 'frutal'], ['maker', 45, 0, 0, ''], ['islay|lagavulin|ahumado', 43, 0, 0, 'ahumado'], ['mezcal', 42, 0, 0, 'ahumado'],
    ['vodka de vainilla', 35, 3, 0, 'vainilla'], ['gin|ginebra', 42, 0, 0, ''], ['vodka', 40, 0, 0, ''],
    ['tequila', 40, 0, 0, ''], ['ron|rhum|cachaca|aguardiente', 40, 0, 0, ''], ['whisk(e)?y|bourbon', 41, 0, 0, ''],
    ['cognac|conac|brandy|calvados|pisco|grappa|armagnac', 40, 0, 0, '']
  ].map(function (f) { return { re: new RegExp(f[0]), abv: f[1], azucar: f[2], acido: f[3], rasgos: f[4] ? f[4].split(' ') : [] }; });

  var SOLIDOS = [['azucar|terron', 100], ['panela', 95]];
  var ML = { ml: 1, dash: 0.8, dashes: 0.8, gota: 0.05, gotas: 0.05, cucharilla: 5, cucharillas: 5, cucharadita: 5, cucharada: 15, cucharadas: 15 };

  function buscar(nombre) {
    var n = C.normal(nombre);
    for (var i = 0; i < TABLA.length; i++) if (TABLA[i].re.test(n)) return TABLA[i];
    return null;
  }

  /** Convierte una linea de ingrediente en volumen o azucar; null si no aporta liquido que contar. */
  function leer(linea) {
    var t = String(linea || '').trim();
    if (/gastrique|glaseado|salsa verde|esferificaciones|espuma de/i.test(t)) return { suelto: t, siempre: true };
    if (!t || /:$/.test(t) || /garnish|decorar|para el borde|hielo (para|picado|en)|^hielo$/i.test(t)) return null;
    var lima = /^(\d+) (?:ud )?lima( fresca)?$/i.exec(t);
    if (lima) return { ml: Number(lima[1]) * 25, nombre: 'zumo de lima' }; // una lima da unos 25 ml
    var m = /^(?:≈ ?)?(\d+(?:[.,]\d+)?)(?: ?[-–\/] ?(\d+(?:[.,]\d+)?))? ?(ml|cl|l|g|gr|kg|dashes|dash|gotas|gota|cucharillas|cucharilla|cucharadita|cucharadas|cucharada)(?![a-záéíóúñ])\s*(.+)$/i.exec(t);
    if (!m) {
      var sin = /^(\d+) (?:ud )?terr[oó]n/i.exec(t);
      if (sin) return { g: Number(sin[1]) * 4, nombre: 'terrón de azúcar' };
      return { suelto: t };
    }
    var n = Number((m[2] || m[1]).replace(',', '.')), u = m[3].toLowerCase(), nombre = m[4];
    if (u === 'cl') { n *= 10; u = 'ml'; }
    if (u === 'l') { n *= 1000; u = 'ml'; }
    if (u === 'kg') { n *= 1000; u = 'g'; }
    var azucarado = SOLIDOS.filter(function (s) { return new RegExp('^(' + s[0] + ')').test(C.normal(nombre)); })[0];
    if (azucarado && !/sirope/i.test(nombre)) return { g: (u === 'g' || u === 'gr' ? n : n * (ML[u] || 1) * 0.85) * azucarado[1] / 100, nombre: nombre };
    if (u === 'g' || u === 'gr') return null; // solido que no es azucar: no cuenta como liquido
    return { ml: n * ML[u], nombre: nombre };
  }

  function tecnica(r) {
    var t = C.normal([r.tecnica, r.pasos].join(' ').slice(0, 400)), solo = C.normal(r.tecnica);
    var base = solo || t;
    if (/licu|batidora|picado|shake|agitad|boston/.test(base)) return 'agitado';
    if (/stir|remov|mezclador/.test(base) && !/directo$/.test(base) && !/^directo en vaso$/.test(base)) return 'removido';
    return 'directo';
  }

  /** Balance de un coctel. `produccion(nombre)` devuelve, si existe, la ficha de una elaboracion. */
  function balance(r, produccion) {
    var ml = 0, alcohol = 0, azucar = 0, acido = 0, rasgos = {}, faltan = [], sueltos = [];
    String(r.ingredientes || '').split('\n').forEach(function (linea) {
      var x = leer(linea);
      if (!x) return;
      if (x.suelto) { if (x.siempre || /completar|al gusto|top|soda|espumoso|champ|cola|ginger|tonica/i.test(x.suelto)) sueltos.push(x.suelto); return; }
      if (x.g !== undefined) { azucar += x.g; return; }
      var d = buscar(x.nombre), sub = null;
      if (/prebatch|premix|^base /i.test(x.nombre) && produccion) sub = produccion(x.nombre);
      if (sub) {
        var s = balance(sub, null);
        if (s && !s.faltan.length && s.volumen > 0) d = { abv: s.alcohol / s.volumen * 100, azucar: s.azucarTotal / s.volumen * 100, acido: s.acidoTotal / s.volumen * 100, rasgos: s.rasgos };
      }
      if (!d) { faltan.push(x.nombre); return; }
      ml += x.ml; alcohol += x.ml * d.abv / 100; azucar += x.ml * d.azucar / 100; acido += x.ml * d.acido / 100;
      d.rasgos.forEach(function (k) { rasgos[k] = (rasgos[k] || 0) + x.ml * (/amargo/.test(k) && x.ml < 5 ? 5 : 1); });
    });
    if (!ml) return null;
    var tec = tecnica(r), a = alcohol / ml;
    var dil = tec === 'directo' ? 0 : C.dilucionEstimada(tec, Math.min(a, 0.45));
    var fin = ml * (1 + dil);
    var res = {
      tecnica: tec, volumen: ml, alcohol: alcohol, azucarTotal: azucar, acidoTotal: acido, dilucion: dil * 100, final: fin,
      abv: alcohol / fin * 100, azucar: azucar / fin * 100, acido: acido / fin * 100, gramosAlcohol: alcohol * 0.789,
      faltan: faltan, sueltos: sueltos,
      rasgos: Object.keys(rasgos).sort(function (x, y) { return rasgos[y] - rasgos[x]; }).slice(0, 4)
    };
    res.perfil = perfil(res);
    return res;
  }

  function perfil(b) {
    var p = [];
    p.push(b.abv < 0.5 ? 'sin alcohol' : b.abv < 10 ? 'ligero' : b.abv < 18 ? 'de graduación media' : b.abv < 25 ? 'potente' : 'muy potente');
    p.push(b.azucar < 3 ? 'seco' : b.azucar < 6 ? 'poco dulce' : b.azucar < 10 ? 'dulzor medio' : 'muy dulce');
    p.push(b.acido < 0.2 ? 'sin acidez marcada' : b.acido < 0.5 ? 'acidez suave' : b.acido < 0.95 ? 'acidez viva' : 'muy ácido');
    return p.join(', ');
  }

  var api = { balance: balance, buscar: buscar, leer: leer };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.balance = api;
})(typeof window === 'undefined' ? this : window);
