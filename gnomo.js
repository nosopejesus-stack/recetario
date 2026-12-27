/* Diseño «gnomo»: portada, turno, favoritos, copas, montaje paso a paso y carga de fotos.
   No contiene datos de recetas: todo sale de la base privada. */
(function (global) {
  'use strict';
  global.gnomo = function (h) {
    // Turno, favoritos y contadores van por cuenta: otra persona en el mismo aparato no ve los suyos.
    var el = h.el, VIEJA = 'gnomo', LLAVE = '', quien = null;
    var turno = {}, fav = {}, hechos = {}, sacado = {}, recientes = [];
    function cuenta(correo) {
      var c = String(correo || '').toLowerCase();
      if (c === quien) return;
      quien = c; LLAVE = 'gnomo.' + c;
      var estado = {};
      try {
        var guardado = global.localStorage.getItem(LLAVE);
        // La primera vez, el dueño hereda lo que había antes sin cuenta.
        if (!guardado && h.dueno() && global.localStorage.getItem(VIEJA)) {
          guardado = global.localStorage.getItem(VIEJA);
          global.localStorage.setItem(LLAVE, guardado);
          global.localStorage.removeItem(VIEJA);
        }
        estado = JSON.parse(guardado) || {};
      } catch (e) { estado = {}; }
      turno = estado.turno || {}; fav = estado.fav || {}; hechos = estado.hechos || {}; sacado = estado.sacado || {}; recientes = estado.recientes || [];
    }
    var actual = '', copas = 1, marcados = {}, paso = 0, reloj = null, candado = null, aviso = null, tAviso = null;

    function guardar() { if (!LLAVE) return; try { global.localStorage.setItem(LLAVE, JSON.stringify({ turno: turno, fav: fav, hechos: hechos, sacado: sacado, recientes: recientes })); } catch (e) { /* sin espacio */ } }
    function vibra(p) { if (global.navigator.vibrate) global.navigator.vibrate(p || 15); }
    function lineas(t) { return String(t || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }
    function normal(t) { return String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim(); }
    function num(s) { return parseFloat(String(s).replace(',', '.')); }
    function es(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }
    function coctel(r) { return !!r && (r.tipo === 'Cóctel' || r.tipo === 'Propuesta'); }
    function buscar(id) { return h.datos().recetas.filter(function (r) { return r.id === id; })[0]; }

    // ---------- Cantidades ----------
    var CANTIDAD = /^(≈ ?)?(\d+(?:[.,]\d+)?)(?: ?([-–]) ?(\d+(?:[.,]\d+)?))?(?: ?(ml|cl|l|g|gr|kg|dash(?:es)?|gotas?|hojas?|unidad(?:es)?|cargas?)(?![a-záéíóúñ]))?\s+(?!\/)(.+)$/i;
    function partes(l) {
      var m = CANTIDAD.exec(l);
      if (!m) return { nombre: l, a: null, texto: l };
      return { aprox: m[1] ? '≈ ' : '', a: num(m[2]), b: m[4] ? num(m[4]) : null, u: (m[5] || '').toLowerCase(), nombre: m[6], texto: l };
    }
    function cantidad(i, n) {
      if (i.a === null) return '';
      return i.aprox + es(i.a * n) + (i.b === null ? '' : '-' + es(i.b * n)) + (i.u ? ' ' + i.u : '');
    }

    // ---------- Turno y favoritos ----------
    function total() { return Object.keys(turno).reduce(function (a, k) { return buscar(k) ? a + turno[k] : a; }, 0); }
    // Cuatro pestañas fijas, como en las apps de cocina profesionales: lo de servicio a un toque.
    var PESTANAS = [['carta', 'Carta', ['carta', 'turno', 'favoritos', 'recientes']], ['buscar', 'Buscar', ['buscar']],
      ['biblioteca', 'Biblioteca', ['lista', 'guia', 'entrada', 'referencia']], ['taller', 'Taller', ['taller', 'calculadoras', 'planificar', 'ofertas', 'insumos', 'insumo', 'higiene']]];
    function pestana(vista) {
      if (vista.p === 'ficha') return vista.vuelta ? pestana(vista.vuelta) : 'carta';
      var x = PESTANAS.filter(function (t) { return t[2].indexOf(vista.p) >= 0; })[0];
      return x ? x[0] : '';
    }
    function barra(vista) {
      var nav = global.document.getElementById('abajo');
      nav.textContent = '';
      nav.hidden = ['editar', 'editarEntrada', 'insumo'].indexOf(vista.p) >= 0;
      var n = total(), activa = pestana(vista);
      PESTANAS.forEach(function (t) {
        nav.appendChild(el('button', { type: 'button', 'aria-current': String(activa === t[0]), onclick: function () {
          h.ir(t[0] === 'biblioteca' ? { p: 'lista', tipo: h.seccion() } : { p: t[0], tipo: 'Cóctel' });
        } }, [el('i', { 'class': 'ico ico-' + t[0], 'aria-hidden': 'true' }), el('span', { texto: t[1] }), t[0] === 'carta' && n ? el('sup', { texto: String(n) }) : null]));
      });
    }
    function visto(r) {
      recientes = [r.id].concat(recientes.filter(function (x) { return x !== r.id; })).slice(0, 12);
      guardar();
    }
    function deshacer(texto, fn) {
      if (aviso) aviso.remove();
      aviso = el('div', { 'class': 'deshacer', role: 'status' }, [el('span', { texto: texto }),
        el('button', { type: 'button', texto: 'Deshacer', onclick: function () { fn(); aviso.remove(); } })]);
      global.document.body.appendChild(aviso);
      clearTimeout(tAviso);
      var este = aviso;
      tAviso = setTimeout(function () { este.remove(); }, 3500);
    }
    function botonMas(r, vista) {
      var b = el('button', { type: 'button', 'class': 'mas' + (turno[r.id] ? ' on' : ''), 'aria-label': 'Añadir al turno', texto: turno[r.id] ? String(turno[r.id]) : '+' });
      function pintar() { b.textContent = turno[r.id] ? String(turno[r.id]) : '+'; b.classList.toggle('on', !!turno[r.id]); barra(vista); }
      b.addEventListener('click', function () {
        turno[r.id] = (turno[r.id] || 0) + 5; guardar(); vibra(); pintar();
        deshacer('+5 ' + r.nombre + ' al turno', function () {
          turno[r.id] = (turno[r.id] || 0) - 5; if (turno[r.id] <= 0) delete turno[r.id]; guardar(); pintar();
        });
      });
      return b;
    }
    function vacio(titulo, texto) {
      return el('div', { 'class': 'vacio' }, [el('h3', { texto: titulo }), el('p', { texto: texto })]);
    }

    function suma() {
      var mapa = new Map();
      Object.keys(turno).forEach(function (id) {
        var r = buscar(id);
        if (!r) return;
        lineas(r.ingredientes).forEach(function (l) {
          var i = partes(l);
          if (i.a === null || /:$/.test(l)) return;
          var u = i.u, k = 1;
          if (u === 'cl') { u = 'ml'; k = 10; } else if (u === 'l') { u = 'ml'; k = 1000; } else if (u === 'kg') { u = 'g'; k = 1000; } else if (u === 'gr') u = 'g';
          else if (/^dash/.test(u)) u = 'dashes'; else if (/^gota/.test(u)) u = 'gotas'; else if (/^hoja/.test(u)) u = 'hojas';
          else if (/^unidad/.test(u)) u = 'unidades'; else if (/^carga/.test(u)) u = 'cargas';
          var clave = normal(i.nombre) + '|' + u;
          var antes = mapa.get(clave) || { nombre: i.nombre, u: u, v: 0 };
          antes.v += (i.b === null ? i.a : i.b) * k * turno[id];
          mapa.set(clave, antes);
        });
      });
      return Array.from(mapa.values()).sort(function (a, b) { return (b.u === 'ml') - (a.u === 'ml') || b.v - a.v; });
    }

    function pantallaTurno(zona, vista) {
      function pintar() {
        zona.textContent = '';
        var ids = Object.keys(turno).filter(buscar), s = suma();
        // Una marca vale mientras cubra la cantidad: si suben las copas, vuelve a estar por sacar.
        function clave(i) { return normal(i.nombre) + '|' + i.u; }
        function listo(i) { return sacado[clave(i)] >= i.v - 0.001; }
        // Lo que ya no lleva ningún cóctel del turno pierde su marca (solo si están todas las fichas cargadas).
        if (ids.length === Object.keys(turno).length) {
          var hay = s.map(clave), sobran = Object.keys(sacado).filter(function (k) { return hay.indexOf(k) < 0; });
          if (sobran.length) { sobran.forEach(function (k) { delete sacado[k]; }); guardar(); }
        }
        var listos = s.filter(listo).length;
        zona.appendChild(el('div', { 'class': 'portadilla' }, [el('span', { 'class': 'serie', texto: 'Antes de abrir' }), el('h1', { texto: 'Mi turno' }),
          el('p', { texto: ids.length ? total() + ' copas · ' + listos + ' de ' + s.length + ' sacados' : 'Sume cócteles con el + de la carta.' })]));
        zona.appendChild(el('div', { 'class': 'rayas' }));
        if (!ids.length) { zona.appendChild(vacio('Nada en la bolsa', 'Sume cócteles desde la carta.')); return; }
        var hoja = el('div', { 'class': 'estrecho' });
        ids.forEach(function (id) {
          function mover(d) { return function () { turno[id] += d; if (turno[id] <= 0) delete turno[id]; guardar(); vibra(); pintar(); barra(vista); }; }
          hoja.appendChild(el('div', { 'class': 'lin' }, [el('span', { texto: buscar(id).nombre }),
            el('button', { type: 'button', 'class': 'redo', texto: '−', 'aria-label': 'Cinco menos', onclick: mover(-5) }), el('em', { texto: String(turno[id]) }),
            el('button', { type: 'button', 'class': 'redo', texto: '+', 'aria-label': 'Cinco más', onclick: mover(5) })]));
        });
        hoja.appendChild(el('h2', { texto: 'Qué sacar' }));
        s.forEach(function (i) {
          hoja.appendChild(casilla(i.nombre, es(i.v) + (i.u ? ' ' + i.u : ''), listo(i), function () { if (listo(i)) delete sacado[clave(i)]; else sacado[clave(i)] = i.v; guardar(); vibra(); pintar(); }));
        });
        hoja.appendChild(el('button', { type: 'button', 'class': 'btn borde', texto: 'Vaciar el turno', onclick: function () {
          if (!global.confirm('¿Vaciar el turno? Se quitan los cócteles y las marcas.')) return;
          turno = {}; sacado = {}; guardar(); vibra(); pintar(); barra(vista);
        } }));
        hoja.appendChild(el('p', { 'class': 'ayuda', texto: 'En medidas con rango (3-4 ml) suma la cifra alta.' }));
        zona.appendChild(hoja);
      }
      pintar();
    }

    function casilla(nombre, medida, hecho, alPulsar) {
      return el('button', { type: 'button', 'class': 'ing' + (hecho ? ' ok' : ''), 'aria-pressed': String(hecho), onclick: alPulsar },
        [el('i', { texto: hecho ? '✓' : '' }), el('span', { texto: nombre }), el('b', { texto: medida })]);
    }

    // ---------- Ficha de un cóctel ----------
    // Se empieza de cero al abrir la ficha desde una lista y al terminar un montaje; un refresco de fondo no toca nada.
    var repintar = null;
    function deCero() { copas = 1; marcados = {}; }
    function entrarEn(r) { if (actual !== r.id) { actual = r.id; deCero(); } }
    function receta(r) {
      entrarEn(r);
      var zona = el('div');
      function pintar() {
        zona.textContent = '';
        zona.appendChild(el('div', { 'class': 'copas' }, [el('span', { texto: 'Copas' }),
          el('button', { type: 'button', 'class': 'redo', texto: '−', 'aria-label': 'Menos', onclick: function () { copas = Math.max(1, copas - 1); vibra(); pintar(); } }),
          el('b', { texto: String(copas) }),
          el('button', { type: 'button', 'class': 'redo', texto: '+', 'aria-label': 'Más', onclick: function () { copas += 1; vibra(); pintar(); } })]));
        lineas(r.ingredientes).forEach(function (l, k) {
          if (/:$/.test(l)) { zona.appendChild(el('div', { 'class': 'fila titulo', texto: l })); return; }
          var i = partes(l);
          zona.appendChild(casilla(i.nombre, cantidad(i, copas), !!marcados[k], function () { marcados[k] = !marcados[k]; vibra(); pintar(); }));
        });
      }
      pintar();
      repintar = pintar;
      return zona;
    }
    function corazon(r) {
      var b = el('button', { type: 'button', 'class': 'redondo corazon', 'aria-label': 'Favorito' });
      function pintar() { b.textContent = fav[r.id] ? '♥' : '♡'; b.setAttribute('aria-pressed', String(!!fav[r.id])); }
      b.addEventListener('click', function () { if (fav[r.id]) delete fav[r.id]; else fav[r.id] = 1; guardar(); vibra(); pintar(); });
      pintar();
      return b;
    }

    // ---------- Montaje paso a paso ----------
    function cerrar() {
      clearInterval(reloj);
      var c = global.document.querySelector('.cocina');
      if (c) c.remove();
      global.document.body.classList.remove('en-servicio');
      if (candado) { candado.release().catch(function () {}); candado = null; }
    }
    function montar(r) {
      entrarEn(r);
      cerrar();
      paso = 0;
      var pasos = lineas(r.pasos), capa = el('div', { 'class': 'cocina', role: 'dialog', 'aria-label': 'Montaje paso a paso' });
      function pintar() {
        clearInterval(reloj);
        capa.textContent = '';
        if (paso >= pasos.length) {
          hechos[r.id] = (hechos[r.id] || 0) + copas; guardar(); vibra();
          capa.className = 'cocina fin';
          capa.appendChild(el('h1', { texto: '¡Listo!' }));
          capa.appendChild(el('p', { texto: copas + ' × ' + r.nombre }));
          capa.appendChild(el('p', { texto: 'Alérgenos: ' + h.alergenos(r) }));
          capa.appendChild(el('button', { type: 'button', 'class': 'grande', texto: 'Volver a la receta', onclick: cerrar }));
          deCero(); if (repintar) repintar();
          return;
        }
        capa.className = 'cocina';
        capa.appendChild(el('div', { 'class': 'arriba serie' }, [el('button', { type: 'button', texto: '✕ Salir', onclick: cerrar }),
          el('span', { texto: r.nombre + ' · paso ' + (paso + 1) + ' de ' + pasos.length })]));
        if (paso === 0) capa.appendChild(el('p', { 'class': 'alergia-paso', texto: 'Alérgenos: ' + h.alergenos(r) }));
        capa.appendChild(el('div', { 'class': 'prog' }, pasos.map(function (_, k) { return el('i', { 'class': k <= paso ? 'on' : '' }); })));
        capa.appendChild(el('p', { 'class': 'paso', texto: pasos[paso] }));
        var como = global.detalle.explica(pasos[paso], r);
        if (como) capa.appendChild(el('p', { 'class': 'como', texto: como }));
        var seg = /(\d+) segundos/.exec(pasos[paso]);
        if (seg) {
          var crono = el('button', { type: 'button', 'class': 'crono', texto: '▶ Cronómetro ' + seg[1] + ' s' });
          crono.addEventListener('click', function () {
            var n = Number(seg[1]);
            clearInterval(reloj); crono.textContent = n + ' s';
            reloj = setInterval(function () {
              n -= 1; crono.textContent = n > 0 ? n + ' s' : '¡Ya!';
              if (n <= 0) { clearInterval(reloj); vibra([200, 100, 200]); }
            }, 1000);
          });
          capa.appendChild(crono);
        }
        capa.appendChild(el('div', { 'class': 'med' }, lineas(r.ingredientes).map(function (l) {
          var i = partes(l);
          return el('div', {}, [el('span', { texto: i.nombre }), el('b', { texto: cantidad(i, copas) })]);
        })));
        capa.appendChild(el('div', { 'class': 'abajo' }, [
          el('button', { type: 'button', 'class': 'atras', texto: '←', 'aria-label': 'Paso anterior', onclick: function () { paso = Math.max(0, paso - 1); pintar(); } }),
          el('button', { type: 'button', 'class': 'sig', texto: paso === pasos.length - 1 ? 'Terminar' : 'Hecho, siguiente', onclick: function () { paso += 1; vibra(); pintar(); } })]));
      }
      pintar();
      global.document.body.appendChild(capa);
      global.document.body.classList.add('en-servicio');
      if (global.navigator.wakeLock) global.navigator.wakeLock.request('screen').then(function (c) {
        if (capa.isConnected) candado = c; else c.release().catch(function () {});
      }, function () {});
    }

    // ---------- Portada ----------
    // ---------- Fotos en bloque (solo el propietario) ----------
    function panelFotos(subir) {
      var entrada = el('input', { type: 'file', accept: 'image/*', multiple: '', 'aria-label': 'Fotos' });
      var estado_ = el('p', { 'class': 'ayuda', role: 'status' });
      entrada.addEventListener('change', function () {
        var archivos = [].slice.call(entrada.files), bien = 0, mal = [];
        entrada.disabled = true;
        var cadena = Promise.resolve();
        archivos.forEach(function (a, n) {
          cadena = cadena.then(function () {
            var nombre = normal(a.name.replace(/\.[^.]+$/, ''));
            var r = h.datos().recetas.filter(function (x) { return normal(x.nombre) === nombre; })[0];
            if (!r) { mal.push(a.name + ' (no hay ficha con ese nombre)'); return null; }
            estado_.textContent = 'Subiendo ' + (n + 1) + ' de ' + archivos.length + ': ' + r.nombre;
            return subir(r, a).then(function () { bien += 1; }, function (e) { mal.push(a.name + ' (' + e.message + ')'); });
          });
        });
        cadena.then(function () {
          entrada.disabled = false; entrada.value = '';
          estado_.textContent = bien + ' fotos puestas.' + (mal.length ? ' Sin poner: ' + mal.join(', ') + '.' : '');
        });
      });
      return el('div', { 'class': 'panel' }, [el('h3', { texto: 'Fotos en bloque' }),
        el('p', { texto: 'Elija varias fotos a la vez. Cada una va a la ficha que se llama como el archivo.' }), entrada, estado_]);
    }

    return {
      coctel: coctel, barra: barra, botonMas: botonMas, vacio: vacio, turno: pantallaTurno, receta: receta, abrir: function (r) { actual = r.id; deCero(); }, corazon: corazon,
      montar: montar, cerrar: cerrar, panelFotos: panelFotos, cuenta: cuenta, visto: visto, total: total,
      recientes: function () { return recientes.map(buscar).filter(Boolean); },
      favorito: function (r) { return !!fav[r.id]; }, hechos: function (r) { return hechos[r.id] || 0; }, partes: partes, cantidad: cantidad
    };
  };
})(window);
