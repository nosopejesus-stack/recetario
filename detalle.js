/* Explicación detallada de cada paso y lo que hay que tener listo antes de empezar.
   No cambia la receta ni añade ingredientes: solo dice cómo se hace lo que la ficha ya pone. */
(function (global) {
  'use strict';

  function plano(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function lineas(t) { return String(t || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }
  function esCoctel(r) { return r.tipo === 'Cóctel' || r.tipo === 'Propuesta'; }
  function todo(r) { return plano([r.tecnica, r.pasos, r.pasos_botella].join(' ')); }
  var FILTRO = /superbag|tela|papel|filtro|chino|estamena/;
  function hayGarnish(r) { return !!r.garnish && !/^(sin (garnish|decoracion)|ninguno|no lleva)/.test(plano(r.garnish)); }

  // ---------- Antes de empezar: pares [qué, detalle] ----------
  function antes(r, producciones) {
    var salen = [], t = todo(r), ing = plano(r.ingredientes);
    function pon(que, como) { if (como) salen.push([que, como]); }
    if (producciones && producciones.length) pon('Tener hecho', producciones.join(', '));
    if (esCoctel(r)) {
      var vaso = r.vaso || '';
      var sinHielo = /^sin hielo/.test(plano(r.hielo));
      var caliente = /caliente/.test(plano([r.tecnica, r.vaso].join(' ')));
      if (vaso) pon('Vaso', vaso + (sinHielo && !caliente && !/fri/.test(plano(vaso)) ? '. Enfriado antes de empezar' : ''));
      pon('Hielo', r.hielo);
      if (hayGarnish(r)) pon('Garnish, ya preparado', r.garnish);
      var util = ['jigger'];
      if (/agit|shake|coctelera/.test(t)) util.push('coctelera', 'colador Hawthorne (gusanillo)');
      if (/remov|mezclador|mixing|stir/.test(t)) util.push('cucharilla de bar');
      if (/mezclador|mixing/.test(t)) util.push('vaso mezclador', 'colador de gusanillo o julep');
      if (/doble colado|colado fino/.test(t)) util.push('colador fino');
      if (/majar|macerar|muddl/.test(t)) util.push('mortero de barra');
      if (/licuar|batidora|blender|triturar/.test(t)) util.push('batidora');
      if (/sifon/.test(t + ing)) util.push('sifón');
      if (/espresso|ristretto/.test(ing)) util.push('máquina de café lista y caliente');
      pon('Utensilios', util.filter(function (u, i) { return util.indexOf(u) === i; }).join(', '));
    } else if (r.tipo === 'Producción') {
      var n = lineas(r.ingredientes).filter(function (l) { return !/:$/.test(l); }).length;
      if (n) pon('Pesar y medir', 'Todo antes de empezar (' + n + (n === 1 ? ' ingrediente' : ' ingredientes') + '), con báscula y jarra medidora');
      var m = [];
      if (/thermomix/.test(t)) m.push('Thermomix');
      else if (/cazo|fuego|hervir|disolver|calentar|reducir/.test(t)) m.push('cazo');
      if (/varillas|batir/.test(t)) m.push('varillas');
      if (/triturar|licuar|batidora|turmix/.test(t)) m.push('batidora');
      if (FILTRO.test(t)) m.push('filtro');
      else if (/colar|filtrar/.test(t)) m.push('colador');
      if (/sifon/.test(t)) m.push('sifón y cargas');
      if (/vacio|roner|sous/.test(t)) m.push('bolsa de vacío');
      if (/botella|embotellar/.test(t)) m.push('botella limpia con tapón');
      m.push('etiqueta y rotulador');
      pon('Material limpio', m.join(', '));
    }
    return salen;
  }

  // ---------- Cómo se hace cada paso ----------
  function explica(linea, r) {
    var p = plano(linea), ing = plano(r.ingredientes), notas = [];
    var cocktail = esCoctel(r);
    var yaTiempo = /\d ?(s\b|seg|segundos|min|minutos|h\b|horas)/.test(p);
    var huevo = /huevo|aquafaba|clara de|\d+ claras?\b|\bclara$/m.test(ing) && !/sin hielo|dry|en seco/.test(todo(r));
    function di(x) { notas.push(x); }

    if (cocktail) {
      if (/^enfriar (el vaso|la copa)/.test(p) && !/agua|congelador/.test(p)) di('Llenar de hielo y agua (o dejar 5 minutos en el congelador) y vaciar bien justo antes de servir.');
      if (/^medir|^poner (todo|en la coctelera)|en la coctelera los|^verter en el (vaso mezclador|mixing)/.test(p) && !/primero/.test(p)) di('Con jigger lleno al ras, en el orden de la receta. Revisar que no falte ninguno' + (/hielo/.test(p) ? '.' : ' antes de poner el hielo.'));
      if (/(^|\. |y )(agitar|agitado)\b/.test(p)) {
        if (huevo) {
          var opcional = lineas(r.ingredientes).filter(function (l) { return /huevo|aquafaba|clara|yema/.test(plano(l)); }).every(function (l) { return /opcional/.test(plano(l)); });
          di((opcional ? 'Si se pone el huevo (es opcional)' : 'Lleva huevo') + ': primero 10 s sin hielo para emulsionar y después con hielo.');
        }
        if (!/dry|sin hielo|en seco|presion|co2|carbonat/.test(p)) di((/llenar|hasta cubrir|con hielo hasta/.test(p) ? 'Cerrar con un golpe seco.' : 'Coctelera con hielo duro, cerrada con un golpe seco.') + ' Agitar con recorrido largo y con fuerza' + (yaTiempo ? '' : ' 10-12 s, hasta que el metal escarche') + '.');
      }
      if (/^(remover|refrescar)\b/.test(p) && !/una vuelta|suavemente/.test(p)) di('Cucharilla pegada a la pared, girando sin golpear el hielo' + (yaTiempo || /hasta/.test(p) ? '.' : ' 20-30 s.') + ' Probar con una pajita: frío y sin punta de alcohol.');
      if (/remover (suavemente|una vuelta)/.test(p)) {
        var gas = /soda|tonica|champan|cava|espumoso|ginger|cola\b|cerveza/.test(p + ' ' + ing);
        di(gas && !yaTiempo ? 'De abajo arriba y lo justo para mezclar, para no perder el gas.' : 'Despacio, de abajo arriba, sin golpear el hielo.');
      }
      if (/doble colado|colado fino/.test(p)) di('Colador Hawthorne en la coctelera y colador fino debajo: se quedan las esquirlas de hielo y la pulpa.');
      else if (/^colar/.test(p) && !/doble|fino/.test(p)) di('Colador bien encajado, en hilo continuo y sin dejar caer hielo.');
      if (/(llenar).*hielo/.test(p) && !/lata|coctelera/.test(p)) di('Hasta arriba: con mucho hielo se enfría antes y se agua menos.');
      if (/^(colocar|poner) (el |un )?(bloque|cubo grande|hielo grande)/.test(p)) di('Si el bloque sale muy frío, dejarlo 1 minuto fuera para que no se raje al verter.');
      if (/majar/.test(p) && !/sin majar/.test(p)) di(/menta|hierbabuena|albahaca|shiso|cilantro/.test(p + ' ' + ing) ? 'Presionar y girar sin triturar: la hierba rota amarga.' : 'Presionar y girar con firmeza, sin golpear el vaso.');
      if (/soda|tonica|champan|cava|espumoso|ginger/.test(p) && /verter|anadir|completar|terminar|top/.test(p)) di('Muy frío y por la pared o sobre la cucharilla, para conservar el gas.');
      if (/flotar|dorso de (una|la) cuchara/.test(p) && !/dorso/.test(p)) di('Sobre el dorso de la cuchara, rozando la superficie y muy despacio.');
      if (/^(decorar|colocar la|anadir el garnish)/.test(p) && hayGarnish(r)) di('Garnish de esta ficha: ' + r.garnish + '.');
      if (/^servir/.test(p) && r.vaso && !/sin remover/.test(p)) di('Repasar antes de sacar: borde limpio, nivel correcto y garnish en su sitio.');
    } else {
      if ((/fuego suave/.test(p) || (/disolver/.test(p) && /calentar|cazo|caliente|fuego/.test(p))) && !/hervir/.test(p)) di('Fuego bajo y removiendo; que no llegue a hervir.');
      if (/^(integrar|mezclar)/.test(p)) di('Hasta que quede homogéneo, repasando el fondo y las paredes.');
      if (/infusion/.test(p)) di('Tapado, para que no se escape el aroma.');
      if (/^(triturar|licuar)/.test(p)) di('Hasta que quede liso; parar si la batidora calienta la mezcla.');
      if (/(colar|filtrar)/.test(p)) {
        if (!FILTRO.test(p) && !FILTRO.test(todo(r))) di(/apretando/.test(p) ? 'Sobre un recipiente limpio, presionando la pulpa hasta sacar todo el líquido.' : 'Sobre un recipiente limpio y seco.');
        else if (/apretando/.test(p)) di('Sobre un recipiente limpio, exprimiendo hasta sacar todo el líquido.');
        else di((/humedecid/.test(p) ? 'Sobre un recipiente limpio' : 'Filtro humedecido sobre un recipiente limpio') + (/sin apretar/.test(p) ? '; no mover mientras gotea.' : '; no mover ni apretar mientras gotea.'));
      }
      if (/^enfriar/.test(p) && !/congel|abatidor/.test(p)) di('El recipiente dentro de otro con agua y hielo, removiendo, y a nevera en cuanto esté frío.');
      if (/sifon/.test(p) && /carga|cerrar|integrar/.test(p)) di('No pasar de la línea de llenado, cerrar bien, cargar, agitar y reposar en nevera. Dosificar boca abajo.');
      if (/embotellar|etiquetar|fechar|guardar en nevera|a nevera/.test(p)) di('Botella o recipiente limpio, con etiqueta: nombre, fecha de elaboración y quién lo hizo.');
      if (/^tostar/.test(p) && !/fuego suave|fuego bajo|horno/.test(p)) di('A fuego medio-bajo, moviendo, hasta que huela; que no se queme.');
      if (/^tatemar/.test(p)) di('En sartén o plancha muy caliente, o sobre la llama, dando vueltas hasta que se marque por fuera.');
    }
    return notas.join(' ');
  }

  var api = { antes: antes, explica: explica };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.detalle = api;
})(typeof window !== 'undefined' ? window : this);
