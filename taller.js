/* Taller: calculadoras, planificación hacia atrás, guía de destilados, ofertas de proveedor,
   parámetros de equipo y modo servicio. */
(function (global) {
  'use strict';

  var APARATOS = ['Sous-vide', 'Centrífuga', 'Sifón', 'Congelación', 'Infusión', 'Reposo', 'Otro'];

  global.taller = function (h) {
    var el = h.el, C = global.calculo;

    function txt(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }
    function num(entrada) {
      var t = String(entrada.value).trim().replace(',', '.');
      if (!t) return null;
      var n = Number(t);
      return isFinite(n) && n >= 0 ? n : null;
    }
    function entrada(valor, decimal, etiqueta) {
      var n = el('input', { type: 'text', inputmode: decimal ? 'decimal' : 'text' });
      n.value = valor === null || valor === undefined ? '' : String(valor).replace(decimal ? '.' : '\u0000', ',');
      if (etiqueta) n.setAttribute('aria-label', etiqueta);
      return n;
    }
    var serie = 0;
    function campo(etiqueta, nodo) {
      nodo.id = 't_' + (++serie);
      return el('div', {}, [el('label', { 'for': nodo.id, texto: etiqueta }), nodo]);
    }
    function selector(opciones, valor) {
      var s = el('select', {}, opciones.map(function (o) { return el('option', { value: o[0], texto: o[1] }); }));
      s.value = valor === undefined ? opciones[0][0] : valor;
      return s;
    }
    function nota(t, clase) { return el('p', { 'class': clase || 'ayuda', texto: t }); }
    function boton(texto, fn, clase) { return el('button', { 'class': clase || 'btn mini', type: 'button', texto: texto, onclick: fn }); }
    function pagina(titulo, sub) {
      var z = el('div', { 'class': 'formulario' }, [el('h2', { texto: titulo })]);
      if (sub) z.appendChild(nota(sub, 'sub'));
      return z;
    }
    function ctx() { return C.contexto(h.datos()); }

    // ---------- Portada del taller: mi producción ----------
    // Lo que se está escribiendo no se pierde al ir a otra pantalla y volver.
    var prod = { id: '', valores: {}, extras: [], rinde: null, quiero: null, unidad: '', nombre: '' };
    function vaciarProd(id) { prod = { id: id, valores: {}, extras: [], rinde: null, quiero: null, unidad: '', nombre: '' }; }

    function inicio(app) {
      var P = global.produccion, z = pagina('Taller', 'Diga qué hace, cuánto pone y cuánto le sale. Le digo la mejor forma de hacerlo.');
      var tipo = el('select', {}, [el('option', { value: '', texto: 'Elegir…' })].concat(P.GRUPOS.map(function (g, i) {
        return el('optgroup', { label: g }, P.TIPOS.filter(function (t) { return t.grupo === i; }).map(function (t) { return el('option', { value: t.id, texto: t.nombre }); }));
      })));
      tipo.value = prod.id;
      var mias = h.datos().recetas.filter(function (r) { return r.tipo === 'Producción' && r.estado !== 'Archivada'; })
        .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
      var mia = selector([['', 'Elegir…']].concat(mias.map(function (r) { return [r.id, r.nombre]; })));
      var zona = el('div');
      tipo.addEventListener('change', function () { vaciarProd(tipo.value); mia.value = ''; formulario(zona); });
      mia.addEventListener('change', function () {
        var r = mias.filter(function (x) { return x.id === mia.value; })[0];
        if (!r) return;
        var l = P.reconocer(r, C.parsearLinea);
        vaciarProd(l.id);
        prod.valores = l.valores; prod.extras = l.extras; prod.rinde = l.rinde; prod.unidad = l.unidad; prod.nombre = r.nombre;
        tipo.value = l.id;
        formulario(zona);
      });
      z.appendChild(el('div', { 'class': 'dos' }, [campo('¿Qué va a hacer?', tipo), mias.length ? campo('O traiga una suya', mia) : null]));
      z.appendChild(zona);
      formulario(zona);

      var mas = el('details', { 'class': 'mas-taller' }, [el('summary', { texto: 'Más herramientas' })]);
      [['planificar', 'Planificar un servicio', 'Cuándo empezar cada producción para llegar a tiempo.'],
        ['calculadoras', 'Calculadoras', 'Grado final, dilución, acidez y Brix.'],
        ['insumos', 'Insumos', 'Grado, precio y alérgenos de cada producto.'],
        ['ofertas', 'Ofertas de proveedor', 'Guarde las propuestas comerciales que consiga.'],
        ['higiene', 'Higiene (APPCC)', 'Temperaturas, limpieza, recepción e incidencias.']].filter(function (p) {
        return h.dueno() || p[0] === 'calculadoras' || p[0] === 'planificar' || p[0] === 'higiene';
      }).forEach(function (p) {
        mas.appendChild(el('button', { 'class': 'insumo', type: 'button', onclick: function () { h.ir({ p: p[0], tipo: 'Taller' }); } },
          [el('b', { texto: p[1] }), el('span', { texto: p[2] })]));
      });
      z.appendChild(mas);
      app.appendChild(z);
    }

    function formulario(zona) {
      zona.textContent = '';
      var P = global.produccion, t = P.porId[prod.id];
      if (!t) return;
      var salida = el('div', { 'class': 'consejo', 'aria-live': 'polite' }), filas = el('div');
      var unidad = prod.unidad || t.sale;
      function pintar() { informe(salida, t); }

      zona.appendChild(el('h3', { texto: 'Lo que pone' }));
      t.roles.forEach(function (r) {
        var n = entrada(prod.valores[r.c] || '', true);
        n.placeholder = '0';
        n.addEventListener('input', function () { prod.valores[r.c] = num(n); pintar(); });
        n.id = 't_' + (++serie);
        filas.appendChild(el('div', { 'class': 'pone' }, [el('label', { 'for': n.id, texto: r.n }), n, el('span', { texto: r.u === 'carga' ? 'cargas' : r.u })]));
      });
      function filaExtra(x) {
        var n = entrada(x.nombre, false, 'Ingrediente'), c = entrada(x.cantidad || '', true, 'Cantidad'), u = selector([['g', 'g'], ['ml', 'ml'], ['ud', 'ud']], ['g', 'ml', 'ud'].indexOf(x.unidad) >= 0 ? x.unidad : 'ud');
        n.placeholder = 'Ingrediente'; c.placeholder = '0'; u.setAttribute('aria-label', 'Unidad');
        x.unidad = u.value;
        n.addEventListener('input', function () { x.nombre = n.value.trim(); pintar(); });
        c.addEventListener('input', function () { x.cantidad = num(c); pintar(); });
        u.addEventListener('change', function () { x.unidad = u.value; pintar(); });
        filas.appendChild(el('div', { 'class': 'pone extra' }, [n, c, u]));
      }
      if (t.libre && !prod.extras.length) prod.extras = [{ nombre: '', cantidad: null, unidad: 'g' }, { nombre: '', cantidad: null, unidad: 'ml' }];
      prod.extras.forEach(filaExtra);
      zona.appendChild(filas);
      zona.appendChild(boton(t.libre ? 'Añadir ingrediente' : 'Añadir otro ingrediente', function () { var x = { nombre: '', cantidad: null, unidad: 'g' }; prod.extras.push(x); filaExtra(x); }, 'btn borde mini'));

      var rinde = entrada(prod.rinde || '', true), quiero = entrada(prod.quiero || '', true);
      rinde.placeholder = quiero.placeholder = '0';
      rinde.addEventListener('input', function () { prod.rinde = num(rinde); pintar(); });
      quiero.addEventListener('input', function () { prod.quiero = num(quiero); pintar(); });
      zona.appendChild(el('div', { 'class': 'dos' }, [campo('Cuánto le sale (' + unidad + ')', rinde), campo('Cuánto quiere sacar (' + unidad + ')', quiero)]));
      zona.appendChild(salida);
      pintar();
    }

    function informe(s, t) {
      var P = global.produccion, a = P.analizar(t.id, prod), u = prod.unidad || t.sale;
      s.textContent = '';
      function cifra(n, un) { return un === 'carga' ? n + (n === 1 ? ' carga' : ' cargas') : C.bonito(n, un); }
      function par(x, y) { return el('div', { 'class': 'par' }, [el('span', { texto: x }), el('span', { texto: y })]); }
      if (t.libre && !a.propio) return;

      // 1. Cómo va lo suyo.
      if (a.propio) {
        var dice = '', mal = false, pc = a.rendimiento ? ' (el ' + Math.round(a.rendimiento) + ' % de lo que pone)' : '', normal_ = a.normal ? 'entre ' + C.bonito(a.normal[0], u) + ' y ' + C.bonito(a.normal[1], u) : '';
        if (a.juicio === 'bien') dice = 'Buen rendimiento: ' + C.bonito(prod.rinde, u) + pc + '. Lo normal es ' + normal_ + '.';
        else if (a.juicio === 'bajo') { mal = true; dice = 'Está perdiendo al menos ' + C.bonito(a.pierde, u) + '. Le salen ' + C.bonito(prod.rinde, u) + ' y lo normal es ' + normal_ + '. ' + (t.menos || ''); }
        else if (a.juicio === 'alto' || a.juicio === 'imposible') { mal = true; dice = 'Le sale más de lo que cabe esperar' + (normal_ ? ' (' + normal_ + ')' : '') + '. Revise la cifra o vuelva a medir.'; }
        else if (a.juicio === 'medido') dice = 'Rinde ' + C.bonito(prod.rinde, u) + pc + '.';
        else if (a.normal) dice = 'Le deberían salir ' + normal_ + '.';
        if (dice) { s.appendChild(el('h3', { texto: 'Su rendimiento' })); s.appendChild(el('p', { 'class': mal ? 'alerta' : 'texto', texto: dice })); }
      }
      if (a.falta) s.appendChild(nota('Para calcular cuánto necesita, ponga primero sus cantidades y cuánto le sale.', 'alerta'));

      // 2. Cantidades.
      var lineas = a.lineas.map(function (l) { return l; }).concat(a.extras);
      if (lineas.length && !(t.libre && !prod.quiero)) {
        s.appendChild(el('h3', { texto: t.libre ? 'Cantidades' : a.ejemplo ? 'Cantidades recomendadas (tanda de ejemplo)' : 'Cantidades recomendadas' }));
        lineas.forEach(function (l) {
          var distinto = l.suyo && Math.abs(l.suyo - l.rec) > Math.max(0.05, l.rec * 0.02), estado = l.estado === 'poco' || l.estado === 'mucho' || l.estado === 'falta';
          s.appendChild(el('div', { 'class': 'dosis' + (estado ? ' cambia' : '') }, [el('span', { texto: l.nombre || 'Ingrediente' }), el('b', { texto: cifra(l.rec, l.unidad) }),
            distinto ? el('small', { texto: 'Usted pone ' + cifra(l.suyo, l.unidad) + (l.estado === 'poco' ? ': es poco. ' : l.estado === 'mucho' ? ': es mucho. ' : '.') + (l.motivo || '') })
              : l.motivo ? el('small', { texto: l.motivo }) : null]));
        });
        if (a.ademas) s.appendChild(par(a.ademas[0], a.ademas[1]));
        if (a.brixRec) s.appendChild(par('Brix al terminar', 'Unos ' + Math.round(a.brixRec) + (a.brix && Math.abs(a.brix - a.brixRec) >= 1 ? ' (el suyo, ' + Math.round(a.brix) + ')' : '')));
        if (a.estima) s.appendChild(par('Le saldrán', (a.suMedida ? '' : 'Unos ') + C.bonito(a.estima, u) + (a.suMedida ? ', con su rendimiento' : a.aprox ? ', como mucho' : '')));
      }

      // 3. Proceso.
      if (t.pasos.length) {
        s.appendChild(el('h3', { texto: 'Cómo hacerlo' }));
        s.appendChild(el('ol', { 'class': 'como-se-hace' }, t.pasos.map(function (p) { return el('li', { texto: p }); })));
        s.appendChild(par('Control', t.control));
        s.appendChild(par('Conservación', t.guarda));
        if (t.alergeno) s.appendChild(par('Alérgeno', t.alergeno));
      }
      var metodo = t.metodo && h.datos().recetas.filter(function (r) { return r.tipo === 'Método' && r.nombre === t.metodo; })[0];
      var botones = [metodo ? boton('Ver el método completo', function () { h.ir({ p: 'ficha', tipo: 'Método', id: metodo.id }); }, 'btn borde mini') : null];
      if (h.dueno()) botones.push(boton('Guardar en Producciones', function () { guardarProd(s, t, a, u); }));
      s.appendChild(el('p', { 'class': 'botonera' }, botones));
    }

    function guardarProd(s, t, a, u) {
      if (s.querySelector('.guardar-prod')) return;
      var nombre = entrada(prod.nombre ? prod.nombre + ' (revisada)' : ''), caja;
      var suyas = a.propio && a.lineas.concat(a.extras).some(function (l) { return l.suyo; });
      var cual = selector([['rec', t.libre ? 'La cantidad calculada' : 'La recomendada']].concat(suyas ? [['mia', 'La mía, tal como la he puesto']] : []), t.libre && !prod.quiero ? 'mia' : 'rec');
      var listo = boton('Guardar', function () {
        if (!nombre.value.trim()) { h.avisar('Ponga un nombre.'); nombre.focus(); return; }
        var rec = cual.value === 'rec', lineas = a.lineas.concat(a.extras).filter(function (l) { return rec ? l.rec > 0 : l.suyo > 0; });
        var sale = rec ? a.estima : prod.rinde, medido = !rec || a.suMedida;
        listo.disabled = true;
        h.llamar('guardar', { id: '', nombre: nombre.value.trim(), tipo: 'Producción', estado: 'Idea', origen: 'Mía', tecnica: t.libre ? '' : t.nombre,
          ingredientes: lineas.map(function (l) { return String(rec ? l.rec : l.suyo).replace('.', ',') + ' ' + (l.unidad === 'carga' ? 'cargas' : l.unidad) + ' ' + (l.nombre || 'Ingrediente'); }).join('\n'),
          pasos: t.pasos.join('\n'), alergenos: t.alergeno || '', rinde: sale ? Math.round(sale) : '', rinde_unidad: sale ? u : '',
          datos: t.guarda ? 'Conservación: ' + t.guarda : '', notas: sale && !medido ? 'Rendimiento calculado: mídalo la primera vez y corrija la ficha.' : '', equipo: [] }, '')
          .then(function (r) { return h.recargarSinPintar().then(function () { h.avisar('Guardada.'); h.ir({ p: 'ficha', tipo: 'Producción', id: r.registro.id }); }); })
          .catch(function (e) { listo.disabled = false; h.fallo(e); });
      });
      caja = el('div', { 'class': 'guardar-prod' }, [el('div', { 'class': 'dos' }, [campo('Nombre', nombre), campo('Qué guardo', cual)]), el('p', { 'class': 'botonera' }, [listo])]);
      s.appendChild(caja);
      nombre.focus();
    }

    // ---------- Calculadoras ----------
    function mezcladora(z) {
      var datos = h.datos(), c = ctx();
      var elegir = selector([['', 'Mezcla en blanco']].concat(datos.recetas.filter(function (r) { return r.tipo !== 'Método' && r.estado !== 'Archivada'; })
        .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); }).map(function (r) { return [r.id, r.nombre]; })));
      var metodo = selector([['agitado', 'Agitado'], ['removido', 'Removido'], ['directo', 'Directo / sin hielo'], ['prebatch', 'Prebatch (agua que añado)']]);
      var dilucion = entrada('', true), filas = el('div'), salida = el('div', { 'class': 'resultado' }), lineas = [];

      function fila(nombre, ml, abv, azucar, acido) {
        var f = { ml: entrada(ml, true, 'ml de ' + nombre), abv: entrada(abv, true, 'Grado de ' + nombre), azucar: entrada(azucar, true, 'Azúcar de ' + nombre), acido: entrada(acido, true, 'Ácido de ' + nombre) };
        var n = entrada(nombre, false, 'Ingrediente');
        var nodo = el('div', { 'class': 'mezcla' }, [n, f.ml, f.abv, f.azucar, f.acido]);
        Object.keys(f).forEach(function (k) { f[k].addEventListener('input', calcular); });
        filas.appendChild(nodo);
        lineas.push(f);
      }
      function cargar() {
        filas.textContent = ''; lineas = [];
        var r = datos.recetas.filter(function (x) { return x.id === elegir.value; })[0];
        if (r) {
          C.escalar(r.id, 1, c).lineas.forEach(function (l) {
            if (l.unidad !== 'ml' || !l.cantidad) return;
            var i = l.ref && l.ref.insumo ? c.insumoPorId[l.ref.insumo] : null;
            fila(l.nombre, l.cantidad, i ? i.abv : null, i ? i.azucar : null, i ? i.acido : null);
          });
        }
        if (!lineas.length) { fila('', '', null, null, null); fila('', '', null, null, null); }
        calcular();
      }
      function calcular() {
        var m = C.mezcla(lineas.map(function (f) { return { ml: num(f.ml), abv: num(f.abv), azucar: num(f.azucar), acido: num(f.acido) }; }),
          metodo.value, num(dilucion));
        salida.textContent = '';
        if (!m) return;
        function dato(a, b) { salida.appendChild(el('div', { 'class': 'par' }, [el('span', { texto: a }), el('span', { texto: b })])); }
        function o(v, u) { return v === null ? 'Faltan datos' : txt(v) + ' ' + u; }
        dato('Antes de diluir', txt(m.volumenInicial) + ' ml');
        dato('Dilución', o(m.dilucion, '%'));
        dato('Volumen final', o(m.volumenFinal, 'ml'));
        dato('Grado final', o(m.abv, '% vol'));
        dato('Azúcar final', o(m.azucar, 'g/100 ml'));
        dato('Ácido final', o(m.acido, '%'));
        if (num(dilucion) === null && (metodo.value === 'agitado' || metodo.value === 'removido')) {
          salida.appendChild(nota('Dilución estimada con la fórmula de Dave Arnold. Si mide la suya, escríbala arriba.'));
        }
      }
      elegir.addEventListener('change', cargar);
      metodo.addEventListener('change', calcular);
      dilucion.addEventListener('input', calcular);
      z.appendChild(el('h3', { texto: 'Grado, azúcar y ácido finales' }));
      z.appendChild(campo('Receta', elegir));
      z.appendChild(el('div', { 'class': 'dos' }, [campo('Técnica', metodo), campo('Dilución medida (%)', dilucion)]));
      z.appendChild(el('div', { 'class': 'mezcla cab' }, ['Ingrediente', 'ml', '% vol', 'Azúcar', 'Ácido'].map(function (t) { return el('span', { texto: t }); })));
      z.appendChild(filas);
      z.appendChild(boton('Añadir línea', function () { fila('', '', null, null, null); }, 'btn borde mini'));
      z.appendChild(salida);
      cargar();
    }

    function sencilla(z, titulo, campos, resolver, ayuda) {
      var entradas = campos.map(function (e) { return entrada('', true); });
      var salida = el('p', { 'class': 'respuesta' });
      function calcular() {
        var v = entradas.map(num);
        salida.textContent = v.some(function (x) { return x === null; }) ? '' : (resolver.apply(null, v) || 'Revise las cifras.');
      }
      entradas.forEach(function (e) { e.addEventListener('input', calcular); });
      z.appendChild(el('h3', { texto: titulo }));
      if (ayuda) z.appendChild(nota(ayuda));
      z.appendChild(el('div', { 'class': 'dos' }, campos.map(function (e, i) { return campo(e, entradas[i]); })));
      z.appendChild(salida);
    }

    function calculadoras(app) {
      var z = pagina('Calculadoras');
      mezcladora(z);
      sencilla(z, 'Ajuste de acidez', ['Líquido (ml)', 'Ácido que tiene (%)', 'Ácido que quiero (%)'], function (ml, a, b) {
        var g = C.ajustarAcido(ml, a, b);
        return g === null ? null : 'Añadir ' + txt(g) + ' g de ácido (cítrico, málico o tartárico).';
      }, 'Cálculo en peso por volumen. Cada ácido sabe distinto: pruebe antes de cerrar.');
      sencilla(z, 'Almíbar a un Brix', ['Agua (g)', 'Brix que quiero'], function (agua, b) {
        var s = C.azucarParaBrix(agua, b);
        return s === null ? null : 'Azúcar: ' + txt(s) + ' g.';
      });
      sencilla(z, 'Corregir Brix', ['Peso del líquido (g)', 'Brix medido', 'Brix que quiero'], function (m, a, b) {
        var x = C.corregirBrix(m, a, b);
        return !x ? null : x.azucar ? 'Añadir ' + txt(x.azucar) + ' g de azúcar.' : x.agua ? 'Añadir ' + txt(x.agua) + ' g de agua.' : 'Ya está.';
      });
      sencilla(z, 'Hidrocoloides', ['Peso del líquido (g)', 'Porcentaje (%)'], function (m, p) {
        var g = C.hidrocoloide(m, p);
        return g === null ? null : 'Pesar ' + txt(g) + ' g (agar, xantana, lecitina…).';
      });
      app.appendChild(z);
    }

    // ---------- Planificar ----------
    function planificar(app) {
      var datos = h.datos();
      var z = pagina('Planificar', 'De la hora de servicio hacia atrás.');
      var opciones = [['', 'Elegir cóctel…']].concat(datos.recetas.filter(function (r) { return (r.tipo === 'Cóctel' || r.tipo === 'Propuesta') && r.estado !== 'Archivada'; })
        .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); }).map(function (r) { return [r.id, r.nombre]; }));
      var pedidos = [], filas = el('div'), salida = el('div', { 'class': 'resultado' });
      var cuando = el('input', { type: 'datetime-local' });
      function fila() {
        var p = { receta: selector(opciones), copas: entrada(10, true, 'Copas') };
        pedidos.push(p);
        filas.appendChild(el('div', { 'class': 'pedido' }, [p.receta, p.copas]));
      }
      function calcular() {
        salida.textContent = '';
        var lista = pedidos.map(function (p) { return { id: p.receta.value, copas: num(p.copas) }; }).filter(function (p) { return p.id && p.copas > 0; });
        if (!lista.length || !cuando.value) { h.avisar('Elija al menos un cóctel con sus copas y la fecha y hora de servicio.'); return; }
        var plan = C.planificar(lista, new Date(cuando.value), ctx());
        if (!plan.pasos.length) salida.appendChild(nota('Estos cócteles no tienen producciones enlazadas.'));
        plan.pasos.forEach(function (p) {
          var hora = p.empezar.toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
          var cuanto = Object.keys(p.necesario).map(function (u) { return C.bonito(p.necesario[u], u); }).join(' + ');
          salida.appendChild(el('div', { 'class': 'paso-plan' }, [
            el('b', { texto: p.sinTiempo ? 'Sin tiempo apuntado' : hora }),
            el('span', { texto: p.nombre + ' · ' + cuanto + (p.tandas ? ' · ' + txt(p.tandas) + ' tandas' : '') }),
            el('small', { texto: p.sinTiempo ? 'Edite la producción y ponga los minutos de trabajo y de espera.' : 'Trabajo ' + p.trabajo + ' min · espera ' + p.espera + ' min' })
          ]));
        });
        plan.avisos.forEach(function (a) { salida.appendChild(nota(a, 'alerta')); });
      }
      z.appendChild(campo('Hora de servicio', cuando));
      z.appendChild(el('label', { texto: 'Cócteles y copas' }));
      z.appendChild(filas);
      fila();
      z.appendChild(el('p', { 'class': 'botonera' }, [boton('Añadir cóctel', fila, 'btn borde mini'), boton('Calcular', calcular)]));
      z.appendChild(salida);
      app.appendChild(z);
    }

    // ---------- Higiene (APPCC) ----------
    var tipoHigiene = 'temperatura';
    var HIGIENE = {
      temperatura: { nombre: 'Temperaturas', que: 'Equipo', lista: ['Nevera de producciones', 'Botellero de barra', 'Cámara', 'Congelador'] },
      limpieza: { nombre: 'Limpieza', que: 'Tarea', lista: ['Superficies y estaciones de barra', 'Cocteleras, jiggers y coladores', 'Neveras y botelleros', 'Máquina de hielo y pala', 'Sifones y biberones', 'Desagües y suelo'] },
      recepcion: { nombre: 'Recepción', que: 'Producto y proveedor', lista: [] },
      incidencia: { nombre: 'Incidencias', que: 'Qué ha pasado', lista: [] }
    };
    function enRango(equipo, grados) { return /congel/i.test(equipo) ? grados <= -18 : grados >= 0 && grados <= 4; }
    function cuando(m) { return new Date(m).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
    function higiene(app) {
      var z = pagina('Higiene', 'Temperaturas, limpieza, recepción e incidencias. Lo apuntado no se borra.');
      z.appendChild(el('div', { 'class': 'pildoras' }, Object.keys(HIGIENE).map(function (k) {
        return el('button', { type: 'button', texto: HIGIENE[k].nombre, 'aria-pressed': String(tipoHigiene === k), onclick: function () { tipoHigiene = k; h.ir({ p: 'higiene', tipo: 'Taller' }); } });
      })));
      var def = HIGIENE[tipoHigiene], t = tipoHigiene;
      var que = el('input', { type: 'text', list: 'higiene_lista' });
      var lista = el('datalist', { id: 'higiene_lista' }, def.lista.map(function (x) { return el('option', { value: x }); }));
      var grados = el('input', { type: 'text', inputmode: 'text', placeholder: t === 'temperatura' ? 'Ej.: 3 o -19' : 'Opcional' });
      var estado = el('select', {}, (t === 'recepcion' ? ['Aceptado', 'Rechazado'] : ['Correcto', 'Con problema']).map(function (x) { return el('option', { value: x, texto: x }); }));
      var obs = el('textarea');
      var campos = [campo(def.que, que), lista];
      if (t === 'temperatura' || t === 'recepcion') campos.push(campo('Temperatura (°C)', grados));
      if (t === 'recepcion') campos.push(campo('Resultado', estado));
      campos.push(campo(t === 'incidencia' ? 'Acción correctora' : t === 'recepcion' ? 'Lote, caducidad y observaciones' : 'Observaciones', obs));
      var guardar = el('button', { 'class': 'btn', type: 'button', texto: t === 'limpieza' ? 'Apuntar como hecho' : 'Apuntar' });
      guardar.addEventListener('click', function () {
        var nombre = que.value.trim(), g = String(grados.value).trim().replace(',', '.'), valor = g === '' ? null : Number(g), nota_ = obs.value.trim();
        if (!nombre) { h.avisar('Falta: ' + def.que.toLowerCase() + '.'); return; }
        if (g !== '' && !isFinite(valor)) { h.avisar('La temperatura no es un número.'); return; }
        if (t === 'temperatura' && valor === null) { h.avisar('Falta la temperatura.'); return; }
        var bien = t === 'temperatura' ? enRango(nombre, valor) : t === 'recepcion' ? estado.value === 'Aceptado' : t !== 'incidencia';
        if (!bien && !nota_) { h.avisar(t === 'temperatura' ? 'Fuera de rango: apunte qué se ha hecho.' : 'Apunte qué se ha hecho.'); return; }
        guardar.disabled = true;
        h.llamar('apuntarHigiene', { tipo: t, elemento: nombre, valor: valor, correcto: bien, nota: nota_ }).then(h.recargarSinPintar).then(function () {
          h.avisar('Apuntado.'); h.ir({ p: 'higiene', tipo: 'Taller' });
        }, function (e) { guardar.disabled = false; h.fallo(e); });
      });
      campos.forEach(function (c) { z.appendChild(c); });
      if (t === 'temperatura') z.appendChild(nota('Rango: neveras de 0 a 4 °C; congelador a -18 °C o menos.'));
      z.appendChild(el('p', { 'class': 'botonera' }, [guardar]));
      var filas = (h.datos().higiene || []).filter(function (x) { return x.tipo === t; })
        .slice().sort(function (a, b) { return String(b.momento).localeCompare(String(a.momento)); });
      z.appendChild(el('h3', { texto: 'Registro' }));
      if (!filas.length) z.appendChild(nota('Todavía no hay apuntes.'));
      filas.slice(0, 60).forEach(function (x) {
        z.appendChild(el('div', { 'class': 'par' }, [el('span', { texto: cuando(x.momento) }),
          el('span', { 'class': x.correcto ? '' : 'alerta', texto: [x.elemento, x.valor === null || x.valor === undefined ? '' : txt(Number(x.valor)) + ' °C',
            x.correcto ? '' : (t === 'temperatura' ? 'fuera de rango' : t === 'recepcion' ? 'rechazado' : 'problema'), x.nota, x.quien].filter(Boolean).join(' · ') })]));
      });
      z.appendChild(el('p', { 'class': 'botonera' }, [boton('Volver', function () { h.ir({ p: 'taller', tipo: 'Taller' }); }, 'btn borde mini')]));
      app.appendChild(z);
    }

    // ---------- Guía ----------
    var buscado = '', categoria = '';
    var CATEGORIAS = ['Agave', 'Whisky', 'Ron y caña', 'Brandy y aguardientes', 'Ginebra, anís y aquavit', 'Vodka',
      'Jerez y generosos', 'Vinos', 'Vinos, vermuts y espumosos', 'Licores', 'Amargos y bitters', 'Asia', 'Sin alcohol'];
    // Palabras con las que cada ficha de la guía aparece en los ingredientes de las recetas.
    var EN_RECETA = {
      'Tequila': 'tequila', 'Mezcal': 'mezcal', 'Sotol, raicilla y bacanora': 'sotol|raicilla|bacanora',
      'Tequila Tres Generaciones Plata': 'tres generaciones', 'Mezcal Casamigos Joven': 'casamigos',
      'Whisky': 'whisk(e)?y|bourbon|scotch|rye', 'Whisky escocés': 'escoces|scotch|islay', 'Whisky irlandés': 'irlandes|irish whisk(e)?y',
      'Bourbon': 'bourbon', 'Whisky de centeno (rye)': 'centeno|rye', 'Whiskey de Tennessee': 'tennessee|jack daniel',
      'Whisky japonés': 'whisk(e)?y japones', "Maker's Mark": "maker'?s mark",
      'Ron': 'ron|rhum', 'Rhum agrícola': 'agricole|agricola', 'Cachaça': 'cachaca', 'Brugal 1888': '1888',
      'The Duppy Share White': 'duppy', 'Worthy Park Rum-Bar Overproof': 'worthy park|rum-bar',
      'Brandy y cognac': 'cognac|conac|brandy', 'Armagnac': 'armagnac', 'Brandy de Jerez': 'brandy de jerez', 'Pisco': 'pisco',
      'Calvados y aguardientes de fruta': 'calvados|kirsch|applejack', 'Grappa y orujo': 'grappa|orujo',
      'Ginebra': 'ginebra|gin', 'Genever': 'genever|jenever', 'Aquavit': 'aquavit|akvavit',
      'Absenta y anisados': 'absenta|pastis|pernod|ouzo|sambuca', 'Ginebra Roku': 'roku', 'Vodka': 'vodka',
      'Jerez': 'jerez|amontillado|oloroso|pedro ximenez|palo cortado|la guita', 'Oporto y otros generosos': 'oporto|madeira|marsala',
      'Manzanilla La Guita': 'la guita', 'Amontillado Don Zoilo': 'don zoilo',
      'Vermut': 'vermut|vermouth', 'Vinos aromatizados y quinados': 'lillet|dubonnet|byrrh|cocchi americano',
      'Champán, cava y prosecco': 'champan|champagne|cava|prosecco', 'Vermut Petroni Blanco': 'petroni', 'Noilly Prat Original Dry': 'noilly',
      'Licores': 'licor', 'Amaretto': 'amaretto', 'Bénédictine y Drambuie': 'benedictine|drambuie', 'Chartreuse': 'chartreuse',
      'Triple sec y curaçao': 'triple sec|curacao|cointreau', 'Licores de fruta y flor': 'cassis|sauco|st-germain|cherry brandy|creme de (mora|violette|violeta|fresa|frambuesa|banana|melocoton)',
      'Falernum y pimienta de Jamaica': 'falernum|pimento dram', 'Ancho Reyes': 'ancho reyes', 'Maraschino Luxardo': 'maraschino|marrasquino',
      'Nixta Licor de Elote': 'nixta', 'Tia Maria': 'tia maria', 'Frangelico': 'frangelico', 'Marie Brizard Cacao Blanco': 'cacao blanco',
      'Amari': 'amaro|fernet|cynar|averna|nonino', 'Bitters': 'bitter|angostura|peychaud', 'Campari': 'campari',
      'Baijiu, shochu y soju': 'baijiu|shochu|soju', 'Sake': 'sake', 'Paragon Rue Berry': 'rue berry'
    };
    function recetasCon(g) {
      var palabras = EN_RECETA[g.nombre] || C.normal(g.nombre).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var re = new RegExp('(^|[^a-z0-9])(' + palabras + ')(s|es)?($|[^a-z0-9])');
      return h.datos().recetas.filter(function (r) {
        if (r.tipo === 'Método' || r.estado === 'Archivada') return false;
        return String(r.ingredientes || '').split('\n').some(function (l) { return re.test(C.normal(l).replace('vinagre de jerez', '')); });
      }).sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    }
    function posicion(familia) { var i = CATEGORIAS.indexOf(familia); return i < 0 ? CATEGORIAS.length : i; }
    function guia(app) {
      var z = pagina('Guía', 'Origen, elaboración y sabor de cada destilado y vino, con sus botellas de referencia. La cata describe el estilo; cada botella varía.');
      var q = el('input', { type: 'search', placeholder: 'Buscar destilado, país o sabor', 'aria-label': 'Buscar en la guía' });
      q.value = buscado;
      var pildoras = el('div', { 'class': 'pildoras' }), filas = el('div');
      function pintar() {
        filas.textContent = ''; pildoras.textContent = '';
        var todas = h.datos().guia, t = C.normal(q.value);
        var familias = todas.map(function (g) { return g.familia; }).filter(function (f, i, a) { return f && a.indexOf(f) === i; })
          .sort(function (a, b) { return posicion(a) - posicion(b) || a.localeCompare(b, 'es'); });
        if (familias.indexOf(categoria) < 0) categoria = '';
        [''].concat(familias).forEach(function (f) {
          pildoras.appendChild(el('button', { type: 'button', texto: f || 'Todo', 'aria-pressed': String(categoria === f), onclick: function () { categoria = f; pintar(); } }));
        });
        var lista = todas.filter(function (g) {
          if (t) return C.normal([g.nombre, g.familia, g.perfil, g.usos, g.origen, g.elaboracion].join(' ')).indexOf(t) >= 0;
          return !categoria || g.familia === categoria;
        }).sort(function (a, b) { return posicion(a.familia) - posicion(b.familia) || (a.tipo === 'Familia' ? -1 : 1) - (b.tipo === 'Familia' ? -1 : 1) || a.nombre.localeCompare(b.nombre, 'es'); });
        var familia = null;
        lista.forEach(function (g) {
          if (g.familia !== familia) { familia = g.familia; filas.appendChild(el('h3', { texto: familia || 'Otros' })); }
          filas.appendChild(el('button', { 'class': 'insumo', onclick: function () { h.ir({ p: 'entrada', tipo: 'Guía', id: g.id }); } }, [
            el('b', { texto: g.nombre }), el('span', { 'class': 'resumen', texto: (g.tipo === 'Producto' ? 'Botella · ' : '') + (g.perfil || g.usos || g.elaboracion) })]));
        });
        if (!lista.length) filas.appendChild(nota('Nada coincide.'));
      }
      q.addEventListener('input', function () { buscado = q.value; pintar(); });
      if (h.dueno()) z.appendChild(el('p', {}, [boton('Añadir a la guía', function () { h.ir({ p: 'editarEntrada', tipo: 'Guía', id: '' }); })]));
      z.appendChild(q);
      z.appendChild(pildoras);
      z.appendChild(filas);
      pintar();
      app.appendChild(z);
    }

    function entradaGuia(app, vista) {
      var g = h.datos().guia.filter(function (x) { return x.id === vista.id; })[0];
      if (!g) return guia(app);
      var z = pagina(g.nombre, [g.familia, g.tipo === 'Producto' ? 'Botella' : '', g.abv !== null ? txt(Number(g.abv)) + ' % vol' : ''].filter(Boolean).join(' · '));
      z.classList.add('guia-ficha');
      [['Origen e historia', g.origen], ['Cómo se hace', g.elaboracion], ['A qué sabe', g.perfil], ['Notas', g.notas]].forEach(function (p) {
        if (!p[1]) return;
        z.appendChild(apartado(p[0], p[1]));
      });
      var ejemplos = ejemplosDe(g);
      if (ejemplos.length) {
        z.appendChild(el('h3', { texto: g.familia === 'Vinos' ? 'Vinos de referencia' : 'Botellas de referencia' }));
        z.appendChild(el('div', { 'class': 'referencias' }, ejemplos.map(function (e, i) {
          return el('button', { type: 'button', 'class': 'referencia', onclick: function () { h.ir({ p: 'referencia', tipo: 'Guía', id: g.id, i: i }); } }, [
            e.foto ? el('img', { src: fotoGuia(e.foto), alt: e.nombre, loading: 'lazy' }) : el('span', { 'class': 'sin-foto', texto: 'Sin foto' }),
            el('b', { texto: e.nombre }), el('span', { texto: [e.productor, e.origen].filter(Boolean).join(' · ') })]);
        })));
      }
      var recetas = recetasCon(g);
      if (recetas.length) {
        z.appendChild(el('h3', { texto: 'En el libro (' + recetas.length + ')' }));
        z.appendChild(el('div', { 'class': 'pildoras recetas' }, recetas.map(function (r) {
          return el('button', { type: 'button', texto: r.nombre, onclick: function () { h.ir({ p: 'ficha', tipo: r.tipo, id: r.id }); } });
        })));
      }
      z.appendChild(el('p', { 'class': 'botonera' }, [boton('Volver', function () { h.ir({ p: 'guia', tipo: 'Guía' }); }, 'btn borde mini'),
        h.dueno() ? boton('Editar', function () { h.ir({ p: 'editarEntrada', tipo: 'Guía', id: g.id }); }) : null]));
      app.appendChild(z);
    }

    function ejemplosDe(g) {
      var e = g.ejemplos;
      if (typeof e === 'string') { try { e = JSON.parse(e); } catch (x) { e = []; } }
      return Array.isArray(e) ? e.filter(function (x) { return x && x.nombre; }) : [];
    }
    function apartado(titulo, texto) {
      return el('section', { 'class': 'apartado' }, [el('h3', { texto: titulo })].concat(String(texto).split(/\n\s*\n/).map(function (t) {
        return el('p', { 'class': 'texto', texto: t.trim() });
      })));
    }
    function fotoGuia(archivo) { return 'fotos/guia/' + encodeURIComponent(archivo) + (window.VERSION_ARCHIVOS || ''); }

    // Una botella o vino de referencia: su foto y su explicación.
    function referenciaGuia(app, vista) {
      var g = h.datos().guia.filter(function (x) { return x.id === vista.id; })[0];
      var e = g && ejemplosDe(g)[vista.i];
      if (!e) return guia(app);
      var z = pagina(e.nombre, [g.nombre, e.abv ? txt(Number(e.abv)) + ' % vol' : ''].filter(Boolean).join(' · '));
      if (e.foto) {
        z.appendChild(el('figure', { 'class': 'foto-referencia' }, [el('img', { src: fotoGuia(e.foto), alt: e.nombre }),
          e.autor || e.licencia ? el('figcaption', {}, [el('span', { texto: 'Foto: ' + [e.autor, e.licencia].filter(Boolean).join(' · ') + ' ' }),
            /^https?:\/\//.test(e.pagina || '') ? el('a', { href: e.pagina, target: '_blank', rel: 'noopener noreferrer', texto: 'Wikimedia Commons' }) : null]) : null]));
      }
      z.classList.add('guia-ficha');
      var quien = [e.productor, e.origen].filter(Boolean).join(' · ');
      if (quien) z.appendChild(el('p', { 'class': 'procedencia', texto: quien }));
      if (e.texto) z.appendChild(apartado('Qué es', e.texto));
      z.appendChild(el('p', { 'class': 'botonera' }, [boton('Volver a ' + g.nombre, function () { h.ir({ p: 'entrada', tipo: 'Guía', id: g.id }); }, 'btn borde mini')]));
      app.appendChild(z);
    }

    function editarEntrada(app, vista) {
      var g = h.datos().guia.filter(function (x) { return x.id === vista.id; })[0]
        || { id: '', nombre: '', tipo: 'Producto', familia: '', abv: null, origen: '', elaboracion: '', perfil: '', usos: '', fuente: '', notas: '' };
      var f = { nombre: entrada(g.nombre), tipo: selector([['Producto', 'Producto'], ['Familia', 'Familia']], g.tipo), familia: entrada(g.familia), abv: entrada(g.abv, true),
        origen: el('textarea'), fuente: entrada(g.fuente), elaboracion: el('textarea'), perfil: el('textarea'), usos: el('textarea'), notas: el('textarea') };
      ['origen', 'elaboracion', 'perfil', 'usos', 'notas'].forEach(function (k) { f[k].value = g[k] || ''; });
      var guardar = el('button', { 'class': 'btn', type: 'submit', texto: 'Guardar' });
      var form = el('form', { 'class': 'formulario' }, [el('h2', { texto: g.id ? 'Editar' : 'Crear entrada' }),
        campo('Nombre', f.nombre), el('div', { 'class': 'dos' }, [campo('Tipo', f.tipo), campo('Familia', f.familia), campo('Grado (% vol)', f.abv)]), campo('Origen e historia', f.origen),
        campo('Cómo se hace', f.elaboracion), campo('A qué sabe', f.perfil), campo('Para qué sirve', f.usos), campo('Fuentes (enlaces separados por espacios)', f.fuente), campo('Notas', f.notas),
        el('div', { 'class': 'barra' }, [boton('Cancelar', function () { h.ir({ p: 'guia', tipo: 'Guía' }); }, 'btn borde'), guardar])]);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var d = { id: g.id };
        ['nombre', 'tipo', 'familia', 'origen', 'fuente', 'elaboracion', 'perfil', 'usos', 'notas'].forEach(function (k) { d[k] = f[k].value.trim(); });
        d.abv = num(f.abv);
        if (ejemplosDe(g).length) d.ejemplos = ejemplosDe(g);
        if (!d.nombre) { h.avisar('Ponga un nombre.'); return; }
        if (d.fuente && !/^https?:\/\//.test(d.fuente)) { h.avisar('La fuente tiene que empezar por https://'); return; }
        guardar.disabled = true;
        h.llamar('guardarGuia', d).then(h.recargarSinPintar).then(function () { h.avisar('Guardado.'); h.ir({ p: 'guia', tipo: 'Guía' }); },
          function (e) { guardar.disabled = false; h.fallo(e); });
      });
      app.appendChild(form);
    }

    // ---------- Ofertas de proveedor ----------
    function ofertas(app) {
      var z = pagina('Ofertas de proveedor', 'Las propuestas comerciales que vaya consiguiendo. Los precios se apuntan en cada insumo.');
      var proveedor = entrada(''), fecha = el('input', { type: 'date' }), notas = el('textarea');
      var archivo = el('input', { type: 'file', accept: '.pdf,.jpg,.jpeg,.png,.webp,.xlsx,.xls,.csv' });
      fecha.value = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      var subir = el('button', { 'class': 'btn mini', type: 'button', texto: 'Guardar oferta' });
      subir.addEventListener('click', function () {
        if (!proveedor.value.trim()) { h.avisar('Ponga el proveedor.'); return; }
        var f = archivo.files[0] || null;
        if (f && f.size > 10000000) { h.avisar('El archivo pasa de 10 MB.'); return; }
        subir.disabled = true;
        h.llamar('guardarOferta', { proveedor: proveedor.value.trim(), fecha: fecha.value, notas: notas.value.trim() }, f)
          .then(h.recargar).then(function () { h.avisar('Oferta guardada.'); }, function (e) { subir.disabled = false; h.fallo(e); });
      });
      [campo('Proveedor', proveedor), campo('Fecha', fecha), campo('Archivo (PDF, foto o Excel)', archivo), campo('Notas', notas),
        el('p', {}, [subir])].forEach(function (n) { z.appendChild(n); });
      h.datos().ofertas.slice().sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); }).forEach(function (o) {
        z.appendChild(el('div', { 'class': 'paso-plan' }, [
          el('b', { texto: o.proveedor + ' · ' + String(o.fecha).split('-').reverse().join('/') }),
          o.notas ? el('span', { texto: o.notas }) : null,
          o.archivo ? boton('Abrir ' + o.nombre_archivo, function () {
            h.llamar('abrirDocumento', o.archivo).then(function (url) {
              var a = el('a', { href: url, download: o.nombre_archivo }); document.body.appendChild(a); a.click(); a.remove();
            }, h.fallo);
          }, 'liga') : null
        ]));
      });
      app.appendChild(z);
    }

    // ---------- Equipo (dentro de la ficha) ----------
    var CAMPOS_EQUIPO = [['temp', 'Temp. (°C)'], ['min', 'Minutos'], ['rpm', 'RPM'], ['cargas', 'Cargas'], ['gas', 'Gas (N2O / CO2)']];
    function editorEquipo(inicial, marcarSucio) {
      var filas = [], zona = el('div');
      function fila(v) {
        var f = { aparato: selector(APARATOS.map(function (a) { return [a, a]; }), v.aparato || APARATOS[0]) };
        CAMPOS_EQUIPO.forEach(function (c) { f[c[0]] = entrada(v[c[0]] || '', false, c[1]); f[c[0]].setAttribute('placeholder', c[1]); });
        var nodo = el('div', { 'class': 'equipo' }, [f.aparato].concat(CAMPOS_EQUIPO.map(function (c) { return f[c[0]]; })));
        nodo.appendChild(boton('Quitar', function () { zona.removeChild(nodo); filas.splice(filas.indexOf(f), 1); marcarSucio(); }, 'liga'));
        nodo.addEventListener('input', marcarSucio);
        zona.appendChild(nodo);
        filas.push(f);
      }
      (Array.isArray(inicial) ? inicial : []).forEach(fila);
      return {
        nodo: el('div', {}, [zona, boton('Añadir aparato', function () { fila({}); marcarSucio(); }, 'btn borde mini')]),
        valor: function () {
          return filas.map(function (f) {
            var o = { aparato: f.aparato.value };
            CAMPOS_EQUIPO.forEach(function (c) { if (f[c[0]].value.trim()) o[c[0]] = f[c[0]].value.trim(); });
            return o;
          });
        }
      };
    }
    function textoEquipo(lista) {
      var unidades = { temp: ' °C', min: ' min', rpm: ' rpm', cargas: ' cargas', gas: '' };
      return (Array.isArray(lista) ? lista : []).map(function (e) {
        return [e.aparato, CAMPOS_EQUIPO.map(function (c) {
          if (!e[c[0]]) return '';
          return c[0] === 'cargas' ? 'cargas: ' + e[c[0]] : e[c[0]] + unidades[c[0]];
        }).filter(Boolean).join(' · ')];
      });
    }

    // ---------- Modo servicio ----------
    var candado = null;
    function pedirCandado() {
      if (!navigator.wakeLock || !document.body.querySelector('.servicio')) return;
      navigator.wakeLock.request('screen').then(function (c) { candado = c; }, function () {});
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) pedirCandado(); });
    function cerrarServicio() {
      var s = document.body.querySelector('.servicio');
      if (s) s.remove();
      document.body.classList.remove('en-servicio');
      if (candado) { candado.release().catch(function () {}); candado = null; }
    }
    function servicio(r) {
      cerrarServicio();
      function lineas(t) { return String(t || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }
      // Se recuerda cómo trabaja: con jigger o con la botella de prebatch.
      var conBotella = false, cuerpo = el('div', { 'class': 'servicio-cuerpo' });
      try { conBotella = !!r.botella && !!r.pasos_botella && global.localStorage.getItem('gobblin.prebatch') === '1'; } catch (e) { /* sin almacén: jigger */ }
      function pintar() {
        cuerpo.textContent = '';
        cambio.textContent = conBotella ? 'Ver con jigger' : 'Ver con prebatch';
        var ing = lineas(conBotella ? r.botella : r.ingredientes), pas = lineas(conBotella ? r.pasos_botella : r.pasos);
        cuerpo.appendChild(el('h1', { texto: r.nombre }));
        cuerpo.appendChild(el('p', { 'class': 'servicio-dato', texto: [r.vaso, r.hielo, r.garnish].filter(Boolean).join(' · ') }));
        // Con prebatch manda el montaje de la copa; lo de la botella entera va aparte, al final.
        if (!conBotella) ing.forEach(function (l) { cuerpo.appendChild(el('div', { 'class': 'servicio-linea', texto: l })); });
        else cuerpo.appendChild(el('p', { 'class': 'servicio-modo', texto: 'Una copa, con la botella ya hecha' }));
        pas.forEach(function (l, i) {
          cuerpo.appendChild(el('button', { 'class': 'servicio-paso', type: 'button', texto: (i + 1) + '. ' + l, onclick: function (ev) { ev.currentTarget.classList.toggle('hecho'); } }));
        });
        var alg = String(r.alergenos || '').trim(), texto = h.alergenos(r);
        cuerpo.appendChild(el('p', { 'class': 'servicio-dato alergenos' + (alg && texto === alg ? '' : ' sin-dato'), texto: 'Alérgenos: ' + texto }));
        if (conBotella) cuerpo.appendChild(el('details', { 'class': 'servicio-botella' }, [el('summary', { texto: 'Para rellenar la botella entera' })].concat(
          ing.map(function (l) { return el('div', { 'class': 'servicio-linea', texto: l }); }))));
      }
      var cambio = boton('', function () {
        conBotella = !conBotella; pintar();
        try { global.localStorage.setItem('gobblin.prebatch', conBotella ? '1' : '0'); } catch (e) { /* no se recuerda */ }
      }, 'btn borde');
      var barra = el('div', { 'class': 'servicio-barra' }, [
        boton('Cerrar', cerrarServicio, 'btn claro'),
        r.botella && r.pasos_botella ? cambio : null
      ]);
      pintar();
      document.body.appendChild(el('div', { 'class': 'servicio', role: 'dialog', 'aria-label': 'Modo servicio' }, [cuerpo, barra]));
      document.body.classList.add('en-servicio');
      pedirCandado();
      if (!navigator.wakeLock) h.avisar('Este navegador no permite mantener la pantalla encendida.', true);
    }

    return {
      inicio: inicio, calculadoras: calculadoras, planificar: planificar, guia: guia, entradaGuia: entradaGuia, referenciaGuia: referenciaGuia, editarEntrada: editarEntrada,
      higiene: higiene, ofertas: ofertas, editorEquipo: editorEquipo, textoEquipo: textoEquipo, servicio: servicio, cerrarServicio: cerrarServicio
    };
  };
})(window);
