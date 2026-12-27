/* Pantallas de laboratorio: escalado en cascada, enlaces, alérgenos heredados, lotes e insumos. */
(function (global) {
  'use strict';

  global.laboratorio = function (h) {
    var el = h.el, C = global.calculo;

    function ctx() { var d = h.datos(); return C.contexto(d); }
    function bloque(titulo, hijos) { return el('div', { 'class': 'bloque' }, [el('h3', { texto: titulo })].concat(hijos)); }
    function fila(a, b) { return el('div', { 'class': 'fila' }, [el('b', { texto: a }), typeof b === 'string' ? el('span', { texto: b }) : b]); }
    function nota(t, clase) { return el('p', { 'class': clase || 'ayuda', texto: t }); }
    function leerNumero(entrada, etiqueta) {
      var t = String(entrada.value).trim().replace(',', '.');
      if (!t) return null;
      var n = Number(t);
      if (!isFinite(n) || n < 0) throw new Error('«' + etiqueta + '» no es un número válido.');
      return n;
    }
    function campo(etiqueta, nodo) {
      nodo.id = 'l_' + etiqueta.replace(/\W+/g, '_');
      return el('div', {}, [el('label', { 'for': nodo.id, texto: etiqueta }), nodo]);
    }
    function entrada(valor, tipo) {
      var n = el('input', { type: 'text', inputmode: tipo === 'num' ? 'decimal' : 'text' });
      n.value = valor === null || valor === undefined ? '' : tipo === 'num' ? String(valor).replace('.', ',') : String(valor);
      return n;
    }
    function selector(opciones, valor) {
      var s = el('select', {}, opciones.map(function (o) { return el('option', { value: o[0], texto: o[1] }); }));
      s.value = valor || opciones[0][0];
      return s;
    }
    function irA(id) {
      var r = h.datos().recetas.filter(function (x) { return x.id === id; })[0];
      if (r) h.ir({ p: 'ficha', tipo: r.tipo, id: r.id });
    }

    // ---------- Alérgenos ----------
    function alergenos(r) {
      if (r.tipo === 'Método') return null;
      var a = C.alergenos(r.id, ctx());
      if (!a.faltan.length && !a.revisar.length) return null;
      var hijos = a.faltan.map(function (f) { return el('p', { 'class': 'alerta', texto: f.alergeno + ': viene de «' + f.de + '» y no está en los alérgenos de esta ficha.' }); });
      if (a.revisar.length) hijos.push(nota('Revisar etiqueta: ' + a.revisar.join(', ')));
      return bloque('Alérgenos heredados', hijos);
    }

    /** Los declarados y, si una elaboración o un insumo trae otro que falta en la ficha, también ese. */
    function textoAlergenos(r) {
      var texto = String(r.alergenos || '').trim() || 'sin verificar', a;
      try { a = C.alergenos(r.id, ctx()); } catch (e) { return texto; }
      a.faltan.forEach(function (f) { texto += ' · ojo: ' + String(f.alergeno).toLowerCase() + ' (por ' + f.de + ')'; });
      if (a.revisar.length) texto += ' · revisar etiqueta: ' + a.revisar.join(', ');
      var d = h.datos();
      if (!d.ingredientes.length && (d.vinculos || []).some(function (v) { return v.ingrediente_id; })) texto += ' · insumos sin cargar: compruebe la etiqueta';
      return texto;
    }

    // ---------- Enlazar nombres ----------
    function enlazador(nombre, c) {
      var datos = h.datos();
      var opciones = [['', 'Elegir…'], ['nuevo', 'Crear insumo con este nombre']]
        .concat(datos.recetas.filter(function (r) { return r.tipo === 'Producción' && r.estado !== 'Archivada'; })
          .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); }).map(function (r) { return ['r:' + r.id, 'Producción · ' + r.nombre]; }))
        .concat(datos.ingredientes.slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); })
          .map(function (i) { return ['i:' + i.id, 'Insumo · ' + i.nombre]; }));
      var s = selector(opciones);
      s.setAttribute('aria-label', 'Enlazar ' + nombre);
      s.addEventListener('change', function () {
        var v = s.value;
        if (!v) return;
        if (v === 'nuevo') { h.ir({ p: 'insumo', tipo: 'Insumos', id: '', nombre: nombre }); return; }
        var destino = v[0] === 'r' ? { receta_id: v.slice(2), ingrediente_id: null } : { ingrediente_id: v.slice(2), receta_id: null };
        s.disabled = true;
        h.llamar('vincular', C.claves(nombre)[0], destino).then(function () {
          return h.recargar();
        }).then(function () { h.avisar('Enlazado.'); }, function (e) { s.disabled = false; h.fallo(e); });
      });
      return el('div', { 'class': 'enlazar' }, [el('span', { texto: nombre }), s]);
    }

    // ---------- Lote de 750 ml o más ----------
    // Las tinturas se dosifican por gotas y lo que se pesa en gramos no se mide en ml: ahí no se aplica.
    function lote750(r) {
      if (r.tipo !== 'Producción' || /tintura|drops/i.test(r.nombre)) return null;
      var c = ctx(), rin = C.rinde(r, c);
      if (!rin) return bloque('Lote de 750 ml o más', [nota('Falta medir cuánto sale. Apúntelo al producir y el lote se calcula solo.')]);
      if (rin.unidad !== 'ml' || rin.cantidad >= 750) return null;
      var factor = Math.ceil(750 / rin.cantidad * 2) / 2;
      var lineas = C.escalar(r.id, factor, c).lineas;
      if (!lineas.length) return null;
      return bloque('Lote de 750 ml o más', [nota('Multiplicado por ' + String(factor).replace('.', ',') + ': salen unos ' +
        C.bonito(rin.cantidad * factor, 'ml') + '. Proporcional a la receta; mida lo que salga.')]
        .concat(lineas.map(function (l) { return fila(C.bonito(l.cantidad, l.unidad), l.nombre); })));
    }

    // ---------- Balance de sabor y grado ----------
    function balanceBloque(r) {
      if (r.tipo !== 'Cóctel' && r.tipo !== 'Propuesta') return null;
      var b = global.balance.balance(r, function (nombre) {
        return h.datos().recetas.filter(function (x) { return x.tipo === 'Producción' && C.normal(x.nombre) === C.normal(nombre); })[0];
      });
      if (!b) return null;
      function n(v, d) { return String(Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).replace('.', ','); }
      if (b.faltan.length) return bloque('Balance', [nota('Sin calcular: no tengo datos de ' + b.faltan.join(', ') + '.')]);
      var como = { agitado: 'agitado', removido: 'removido', directo: 'directo en vaso, sin contar el hielo' }[b.tecnica];
      var filas = [fila(n(b.abv, 1) + ' %', 'Grado en copa'), fila(n(b.final, 0) + ' ml', 'En copa (' + n(b.volumen, 0) + ' ml antes; ' + como + ')'),
        fila(n(b.azucar, 1) + ' g', 'Azúcar por 100 ml'), fila(n(b.acido, 2) + ' g', 'Ácido por 100 ml'), fila(n(b.gramosAlcohol, 0) + ' g', 'Alcohol puro por copa')];
      var texto = b.perfil.charAt(0).toUpperCase() + b.perfil.slice(1) + '.' + (b.rasgos.length ? ' Notas: ' + b.rasgos.join(', ') + '.' : '');
      var extra = b.sueltos.length ? [nota('No cuenta lo que va sin medida: ' + b.sueltos.join(', ') + '.')] : [];
      return bloque('Balance estimado', [nota(texto, 'texto')].concat(filas, extra));
    }

    // ---------- Escalado ----------
    function escalado(r) {
      var c = ctx(), produccion = r.tipo === 'Producción';
      if (r.tipo === 'Método' && !r.rinde) return null;
      if (!C.escalar(r.id, 1, c).lineas.length) return null;
      var rin = produccion ? C.rinde(r, c) : null;
      var etiqueta = !produccion ? 'Número de copas' : rin ? 'Cantidad a producir (' + rin.unidad + ')' : 'Número de tandas';
      var cantidad = entrada(!produccion ? 10 : rin ? rin.cantidad : 1, 'num');
      cantidad.setAttribute('aria-label', etiqueta);
      var salida = el('div', { 'class': 'resultado' });
      function calcular() {
        var n;
        try { n = leerNumero(cantidad, etiqueta); } catch (e) { h.avisar(e.message); return; }
        if (!n) { h.avisar('Ponga una cantidad mayor que cero.'); return; }
        var factor = produccion && rin ? n / rin.cantidad : n;
        var res = C.escalar(r.id, factor, c);
        salida.textContent = '';
        function titulo(t) { salida.appendChild(el('h4', { texto: t })); }
        titulo('Esta receta');
        res.lineas.forEach(function (l) { salida.appendChild(fila(C.bonito(l.cantidad, l.unidad), l.nombre)); });
        if (res.producciones.length) {
          titulo('Producciones, en orden de hacerlas');
          res.producciones.forEach(function (p) {
            var pedido = Object.keys(p.necesario).map(function (u) { return C.bonito(p.necesario[u], u); }).join(' + ');
            var tandas = p.tandas ? ' · ' + String(Math.round(p.tandas * 100) / 100).replace('.', ',') + ' tandas' : '';
            salida.appendChild(fila(pedido, el('button', { 'class': 'liga', texto: p.nombre + tandas, onclick: function () { irA(p.id); } })));
          });
        }
        if (res.insumos.length) {
          titulo('Insumos totales');
          res.insumos.forEach(function (x) { salida.appendChild(fila(x.cantidad ? C.bonito(x.cantidad, x.unidad) : '', x.nombre)); });
          var k = C.coste(res.insumos, c);
          if (h.dueno()) {
            titulo('Coste de insumos');
            salida.appendChild(nota(k.completo ? k.suma.toFixed(2).replace('.', ',') + ' €'
              : 'Sin total: faltan precio o formato de ' + k.faltan.length + ' de ' + res.insumos.length + ' insumos.'));
          }
        }
        res.avisos.forEach(function (a) { salida.appendChild(el('p', { 'class': 'alerta', texto: a })); });

        var sueltos = [];
        res.insumos.forEach(function (x) { if (!x.insumo && sueltos.indexOf(x.nombre) < 0) sueltos.push(x.nombre); });
        if (sueltos.length && h.dueno()) {
          var detalle = el('details', {}, [el('summary', { texto: 'Enlazar nombres sin ficha (' + sueltos.length + ')' })]
            .concat(sueltos.map(function (s) { return enlazador(s, c); })));
          salida.appendChild(detalle);
        }
      }
      return bloque('Escalar', [el('div', { 'class': 'escalar' }, [el('label', { texto: etiqueta }), cantidad,
        el('button', { 'class': 'btn mini', type: 'button', texto: 'Calcular', onclick: calcular })]), salida]);
    }

    // ---------- Lotes ----------
    function lotes(r) {
      if (r.tipo !== 'Producción') return null;
      var datos = h.datos(), c = ctx(), actual = C.rinde(r, c);
      var hoy = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      var fecha = el('input', { type: 'date' }); fecha.value = hoy;
      var bruto = entrada('', 'num'), neto = entrada('', 'num');
      var unidad = selector([['ml', 'ml'], ['g', 'g']], actual ? actual.unidad : 'ml');
      var apuntar = el('button', { 'class': 'btn mini', type: 'button', texto: 'Apuntar producción' });
      apuntar.addEventListener('click', function () {
        var lote;
        try {
          lote = { receta_id: r.id, fecha: fecha.value || hoy, bruto: leerNumero(bruto, 'Bruto') || null, neto: leerNumero(neto, 'Neto'), unidad: unidad.value };
        } catch (e) { h.avisar(e.message); return; }
        if (!lote.neto) { h.avisar('Falta el neto: lo que sale de verdad.'); return; }
        apuntar.disabled = true;
        h.llamar('apuntarLote', lote).then(h.recargar).then(function () { h.avisar('Lote apuntado.'); },
          function (e) { apuntar.disabled = false; h.fallo(e); });
      });
      var lista = datos.lotes.filter(function (l) { return l.receta_id === r.id; })
        .sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)) || b.id - a.id; }).slice(0, 12)
        .map(function (l) {
          var m = C.merma(l.bruto, l.neto);
          return fila(String(l.fecha).split('-').reverse().join('/'), C.bonito(Number(l.neto), l.unidad) + ' netos'
            + (m ? ' de ' + C.bonito(Number(l.bruto), l.unidad) + ' · rinde ' + String(Math.round(m.rendimiento * 10) / 10).replace('.', ',') + ' %' : ''));
        });
      return bloque('Lotes y merma', [
        nota(actual ? 'Rendimiento que se usa: ' + C.bonito(actual.cantidad, actual.unidad) + ' (' + actual.origen + ').' : 'Sin rendimiento: apunte un lote o rellene «Rinde» al editar.'),
        el('div', { 'class': 'lote' }, [campo('Fecha', fecha), campo('Bruto inicial', bruto), campo('Neto final', neto), campo('Unidad', unidad)]),
        apuntar].concat(lista));
    }

    // ---------- Insumos ----------
    var buscado = '';
    function listaInsumos(app) {
      var datos = h.datos();
      var zona = el('div', { 'class': 'formulario' });
      var filas = el('div');
      var q = el('input', { type: 'search', placeholder: 'Buscar insumo', 'aria-label': 'Buscar insumo' });
      q.value = buscado;
      function pintar() {
        filas.textContent = '';
        var t = C.normal(q.value);
        var visibles = datos.ingredientes.filter(function (i) { return !t || C.normal(i.nombre + ' ' + i.categoria + ' ' + i.alias).indexOf(t) >= 0; })
          .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
        filas.appendChild(nota(visibles.length + ' insumos'));
        visibles.slice(0, 80).forEach(function (i) {
          var extra = [i.categoria, i.abv !== null ? String(i.abv).replace('.', ',') + ' % vol' : '',
            i.precio !== null && i.envase ? String(i.precio).replace('.', ',') + ' € / ' + i.envase + ' ' + i.unidad : ''].filter(Boolean).join(' · ');
          filas.appendChild(el('button', { 'class': 'insumo', onclick: function () { h.ir({ p: 'insumo', tipo: 'Insumos', id: i.id }); } },
            [el('b', { texto: i.nombre }), el('span', { texto: extra })]));
        });
        if (visibles.length > 80) filas.appendChild(nota('Escriba en el buscador para ver el resto.'));
      }
      q.addEventListener('input', function () { buscado = q.value; pintar(); });
      [el('h2', { texto: 'Insumos' }), nota('Grado, azúcar, ácido, precio y alérgenos de cada producto.', 'sub'),
        el('p', {}, [el('button', { 'class': 'btn mini', texto: 'Nuevo insumo', onclick: function () { h.ir({ p: 'insumo', tipo: 'Insumos', id: '' }); } })]),
        q, filas].forEach(function (n) { zona.appendChild(n); });
      pintar();
      app.appendChild(zona);
    }

    function editarInsumo(app, vista) {
      var i = h.datos().ingredientes.filter(function (x) { return x.id === vista.id; })[0]
        || { id: '', nombre: vista.nombre || '', alias: '', categoria: '', unidad: 'ml', abv: null, azucar: null, acido: null, precio: null, envase: null, merma: 0, alergenos: '', notas: '' };
      var f = {
        nombre: entrada(i.nombre), categoria: entrada(i.categoria),
        unidad: selector([['ml', 'ml'], ['g', 'g'], ['ud', 'unidades']], i.unidad),
        abv: entrada(i.abv, 'num'), azucar: entrada(i.azucar, 'num'), acido: entrada(i.acido, 'num'),
        precio: entrada(i.precio, 'num'), envase: entrada(i.envase, 'num'), merma: entrada(i.merma, 'num'),
        alergenos: entrada(i.alergenos), alias: el('textarea'), notas: el('textarea')
      };
      f.alias.value = i.alias; f.notas.value = i.notas;
      var guardar = el('button', { 'class': 'btn', type: 'submit', texto: 'Guardar' });
      var form = el('form', { 'class': 'formulario' }, [
        el('h2', { texto: i.id ? 'Insumo' : 'Nuevo insumo' }),
        campo('Nombre', f.nombre), campo('Otros nombres con los que aparece (uno por línea)', f.alias),
        el('div', { 'class': 'dos' }, [campo('Categoría', f.categoria), campo('Unidad', f.unidad),
          campo('Grado (% vol)', f.abv), campo('Azúcar (g por 100)', f.azucar), campo('Ácido (%)', f.acido), campo('Merma de limpieza (%)', f.merma),
          campo('Precio del envase (€)', f.precio), campo('Contenido del envase (en la unidad)', f.envase)]),
        campo('Alérgenos', f.alergenos), campo('Notas', f.notas),
        el('div', { 'class': 'barra' }, [el('button', { 'class': 'btn borde', type: 'button', texto: 'Cancelar', onclick: function () { h.ir({ p: 'insumos', tipo: 'Insumos' }); } }), guardar])
      ]);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var d;
        try {
          d = {
            id: i.id, nombre: f.nombre.value.trim(), alias: f.alias.value.trim(), categoria: f.categoria.value.trim(), unidad: f.unidad.value,
            abv: leerNumero(f.abv, 'Grado'), azucar: leerNumero(f.azucar, 'Azúcar'), acido: leerNumero(f.acido, 'Ácido'),
            precio: leerNumero(f.precio, 'Precio'), envase: leerNumero(f.envase, 'Contenido') || null, merma: leerNumero(f.merma, 'Merma') || 0,
            alergenos: f.alergenos.value.trim(), notas: f.notas.value.trim()
          };
        } catch (e) { h.avisar(e.message); return; }
        if (!d.nombre) { h.avisar('Ponga un nombre.'); return; }
        guardar.disabled = true;
        h.llamar('guardarInsumo', d).then(h.recargarSinPintar).then(function () {
          h.avisar('Guardado.');
          h.ir({ p: 'insumos', tipo: 'Insumos' });
        }, function (e) { guardar.disabled = false; h.fallo(e); });
      });
      app.appendChild(form);
    }

    return { alergenos: alergenos, textoAlergenos: textoAlergenos, escalado: escalado, lote750: lote750, balance: balanceBloque, lotes: lotes, listaInsumos: listaInsumos, editarInsumo: editarInsumo };
  };
})(window);
