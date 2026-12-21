(function () {
  'use strict';
  var SECCIONES = [['Cóctel', 'Cócteles', 'La carta y los clásicos de la casa.'], ['Propuesta', 'Ideas', 'Cócteles por desarrollar.'],
    ['Producción', 'Producciones', 'Siropes, prebatch, tinturas y espumas.'], ['Método', 'Métodos', 'Técnicas de elaboración.']];
  var ESTADOS = ['Idea', 'Vigente', 'Archivada'];
  // Una imagen distinta por portada (ingredientes generados en el PC del dueño; no hay derechos de terceros).
  var VER = window.VERSION_ARCHIVOS || '';
  var TEMA = { 'Cóctel': 'cocteles', 'Propuesta': 'ideas', 'Producción': 'producciones', 'Método': 'metodos' };
  function imagenPortada(tema) {
    var nombre = 'portada-' + tema + '.jpg';
    return (window.INCRUSTADAS || {})[nombre] || 'fotos/' + nombre;
  }
  // Una ficha sin imagen propia se pinta como lámina (clase «sin-foto» en el CSS): ninguna imagen se repite.
  var SIN_FOTO = 'none';

  var registros = [], ajustes = {}, fotos = {}, pidiendo = {};
  var vista = { p: 'lista', tipo: 'Cóctel', id: '' }, filtro = '', texto = '', sucio = false;
  var app = document.getElementById('app');
  var extra = { ingredientes: [], vinculos: [], lotes: [], guia: [], ofertas: [], higiene: [] };
  var lab = null, tal = null, comp = null, gn = null, volverY = 0;
  function soyDueno() { return ajustes.rol === 'propietario'; }
  var ultimoApunte = '';
  function apuntar(accion, detalle) {
    var clave = accion + '|' + (detalle || '');
    if (soyDueno() || clave === ultimoApunte || !servidor.apuntarAcceso) return;
    ultimoApunte = clave;
    servidor.apuntarAcceso(accion, detalle).catch(function () {});
  }

  /** Letras de la palabra más larga: el CSS reduce el título para que nunca se parta. */
  function medir(nodo, texto) {
    var largo = String(texto).split(/\s+/).reduce(function (m, p) { return Math.max(m, p.length); }, 1);
    nodo.style.setProperty('--largo', Math.max(largo, 7));
    return nodo;
  }

  function el(tag, props, hijos) {
    var n = document.createElement(tag);
    for (var k in props || {}) {
      if (k === 'texto') n.textContent = props[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), props[k]);
      else n.setAttribute(k, props[k]);
    }
    [].concat(hijos || []).forEach(function (h) { if (h) n.appendChild(typeof h === 'string' ? document.createTextNode(h) : h); });
    return n;
  }

  function llamar(fn) {
    var args = [].slice.call(arguments, 1);
    return servidor[fn].apply(null, args);
  }

  var reloj;
  function avisar(msg, largo) {
    var a = document.getElementById('aviso');
    a.textContent = msg; a.style.display = 'block';
    clearTimeout(reloj);
    reloj = setTimeout(function () { a.style.display = 'none'; }, largo ? 8000 : 3200);
  }
  function fallo(e) {
    if (e && e.codigo === 'sesion') { acceso(); }
    avisar('No se ha podido: ' + (e && e.message ? e.message : e), true);
  }

  function porNombre(a, b) {
    var na = Number((/Número en carta: *(\d+)/.exec(a.datos) || [])[1] || 999);
    var nb = Number((/Número en carta: *(\d+)/.exec(b.datos) || [])[1] || 999);
    return na - nb || a.nombre.localeCompare(b.nombre, 'es');
  }
  function buscar(id) { return registros.filter(function (r) { return r.id === id; })[0]; }
  function fondo(r) { return fotos[r.foto] ? 'url("' + fotos[r.foto] + '")' : SIN_FOTO; }
  function cinta(tema) {
    var nodo = el('div', { 'class': 'cinta', 'aria-hidden': 'true' });
    nodo.style.setProperty('--fondo', 'url("' + imagenPortada(tema) + '")');
    return nodo;
  }
  /** Lámina sin foto: la inicial y la posición de la luz salen del nombre, así cada ficha es distinta. */
  function placa(nodo, r) {
    var nombre = String(r.nombre || ''), h = 0;
    for (var i = 0; i < nombre.length; i++) h = (h * 31 + nombre.charCodeAt(i)) % 9973;
    nodo.setAttribute('data-inicial', ((/[0-9A-Za-zÀ-ÖØ-öø-ÿ]/.exec(nombre) || [''])[0]).toUpperCase());
    nodo.style.setProperty('--luz-x', (12 + h % 76) + '%');
    nodo.style.setProperty('--luz-y', (8 + (h * 7) % 48) + '%');
  }
  function pintarFoto(nodo, r) {
    placa(nodo, r);
    function poner() { nodo.style.setProperty('--fondo', fondo(r)); nodo.classList.toggle('sin-foto', !fotos[r.foto]); }
    poner();
    if (!r.foto || fotos[r.foto]) return;
    if (!pidiendo[r.foto]) pidiendo[r.foto] = llamar('foto', r.id).then(function (d) { fotos[r.foto] = d; });
    pidiendo[r.foto].then(poner, function () { delete pidiendo[r.foto]; });
  }

  // ---------- Navegación ----------
  function ir(nueva, sinHistoria) {
    if (sucio && !window.confirm('Hay cambios sin guardar. ¿Salir sin guardar?')) return;
    sucio = false;
    vista = nueva;
    if (!sinHistoria) window.history.pushState(nueva, '');
    pintar();
    window.scrollTo(0, 0);
  }

  function pintar() {
    var nav = document.getElementById('nav');
    nav.textContent = '';
    SECCIONES.forEach(function (s) {
      nav.appendChild(el('button', {
        texto: s[1], 'aria-current': String(vista.p === 'lista' && vista.tipo === s[0]),
        onclick: function () { filtro = ''; texto = ''; ir({ p: 'lista', tipo: s[0] }); }
      }));
    });
    [['Guía', 'guia', ['guia', 'entrada', 'referencia', 'editarEntrada']], ['Taller', 'taller', ['taller', 'calculadoras', 'planificar', 'ofertas', 'insumos', 'insumo', 'higiene']]].forEach(function (s) {
      nav.appendChild(el('button', {
        texto: s[0], 'aria-current': String(s[2].indexOf(vista.p) >= 0),
        onclick: function () { ir({ p: s[1], tipo: s[0] }); }
      }));
    });
    app.textContent = '';
    tal.cerrarServicio();
    gn.cerrar();
    document.body.classList.toggle('equipo', !soyDueno());
    var soloDueno = ['editar', 'ofertas', 'insumos', 'insumo', 'editarEntrada'];
    if (!soyDueno() && soloDueno.indexOf(vista.p) >= 0) vista = { p: 'lista', tipo: 'Cóctel', id: '' };
    gn.barra(vista);
    if (vista.p === 'turno') { var t = el('main', { 'class': 'plena' }); app.appendChild(t); return gn.turno(t, vista); }
    if (vista.p === 'favoritos') return favoritos();
    if (vista.p === 'taller') { app.appendChild(cinta('taller')); return tal.inicio(app); }
    if (vista.p === 'calculadoras') return tal.calculadoras(app);
    if (vista.p === 'planificar') return tal.planificar(app);
    if (vista.p === 'ofertas') return tal.ofertas(app);
    if (vista.p === 'higiene') return tal.higiene(app);
    if (vista.p === 'guia') { app.appendChild(cinta('guia')); return tal.guia(app); }
    if (vista.p === 'entrada') {
      var g = extra.guia.filter(function (x) { return x.id === vista.id; })[0];
      if (g) apuntar('guia', g.nombre);
      return tal.entradaGuia(app, vista);
    }
    if (vista.p === 'referencia') return tal.referenciaGuia(app, vista);
    if (vista.p === 'editarEntrada') return tal.editarEntrada(app, vista);
    if (vista.p === 'insumos') return lab.listaInsumos(app);
    if (vista.p === 'insumo') return lab.editarInsumo(app, vista);
    if (vista.p === 'ficha' && buscar(vista.id)) return ficha(buscar(vista.id));
    if (vista.p === 'editar') return editar(vista.id ? buscar(vista.id) : null);
    if (vista.p === 'ajustes') return pantallaAjustes();
    lista();
  }

  // ---------- Lista ----------
  function lista() {
    var seccion = SECCIONES.filter(function (s) { return s[0] === vista.tipo; })[0] || SECCIONES[0];
    var carta = seccion[0] === 'Cóctel';
    var zona = el('main');
    var entrada = el('input', { type: 'search', placeholder: 'Nombre o botella…', 'aria-label': 'Buscar', value: texto });
    entrada.addEventListener('input', function () { texto = entrada.value; contenido(zona, seccion); });
    app.appendChild(el('section', { 'class': 'hero' + (carta ? '' : ' azul') }, [el('div', { 'class': 'estrecho' }, [
      el('h1', { texto: carta ? '¿Qué montamos hoy?' : seccion[1] }),
      carta ? null : el('p', { texto: cuantas(seccion[0]) }),
      carta ? el('img', { 'class': 'mascota', src: 'fotos/gnomo-libro.jpg' + VER, alt: '' }) : null
    ])]));
    app.appendChild(el('div', { 'class': 'rayas' }));
    app.appendChild(el('div', { 'class': 'buscar' }, [entrada]));
    app.appendChild(zona);
    contenido(zona, seccion);
  }

  function favoritos() {
    var visibles = registros.filter(gn.favorito).sort(porNombre);
    app.appendChild(el('div', { 'class': 'portadilla' }, [el('span', { 'class': 'serie', texto: 'Los suyos' }), el('h1', { texto: 'Favoritos' })]));
    app.appendChild(el('div', { 'class': 'rayas' }));
    app.appendChild(el('main', {}, [visibles.length ? rejilla(visibles, '') : gn.vacio('Aún sin favoritos', 'Toque el corazón en un cóctel.')]));
  }

  function cuantas(tipo) {
    var n = registros.filter(function (r) { return r.tipo === tipo; }).length;
    return n + (n === 1 ? ' ficha' : ' fichas');
  }

  function rejilla(visibles, chip) {
    return el('div', { 'class': 'rejilla' }, visibles.map(function (r) {
      var numero = (/Número en carta: *(\d+)/.exec(r.datos || '') || [])[1];
      var lamina = el('span', { 'class': 'lamina' });
      pintarFoto(lamina, r);
      var etiqueta = [chip ? r[chip] : '', r.estado === 'Vigente' ? '' : r.estado].filter(Boolean).join(' · ');
      var t = el('button', { 'class': 'tarjeta', type: 'button', onclick: function () {
        volverY = window.scrollY;
        ir({ p: 'ficha', tipo: r.tipo, id: r.id, desde: vista.p === 'favoritos' ? 'favoritos' : 'lista' });
      } }, [lamina, el('span', { 'class': 'rotulo' }, [medir(el('span', { 'class': 'nombre', texto: r.nombre }), r.nombre),
        el('span', { 'class': 'pie', texto: r.tecnica || r.resumen || '' })])]);
      return el('div', { 'class': 'car' }, [t,
        numero ? el('span', { 'class': 'num serie', texto: 'Nº ' + ('00' + numero).slice(-3) }) : null,
        etiqueta ? el('span', { 'class': 'chip' + (numero ? ' bajo' : ''), texto: etiqueta }) : null,
        gn.coctel(r) ? gn.botonMas(r, vista) : null]);
    }));
  }

  // La marca es el gnomo con su libro, sin nombre.
  function titulo() {
    return el('h1', { 'class': 'logo-titulo' }, [el('img', { src: 'fotos/gnomo-suelto.png' + VER, alt: 'Recetario', 'class': 'gnomo-acceso' })]);
  }

  function normal(t) { return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  // La carta abre con lo propio (y lo que aún no tiene colección); el resto, cada uno en su botón.
  function propio(r) { return !r.coleccion || r.coleccion === 'Propias'; }
  function familia(r) {
    var m = /^(Aterciopelados|Fluidos|Clarificados)/.exec(r.resumen || '');
    return m ? m[1] : 'Otros';
  }
  function esPrebatch(r) { return /^(prebatch|premix|base )|prebatch/i.test(r.nombre) || /· prebatch/i.test(r.resumen || ''); }
  function numeroCarta(r) { return (/Número en carta: *(\d+)/.exec(r.datos || '') || [])[1]; }

  function contenido(zona, seccion) {
    zona.textContent = '';
    var q = normal(texto.trim());
    var base = registros.filter(function (r) {
      if (q) return normal(CAMPOS_BUSQUEDA.map(function (c) { return r[c] || ''; }).join(' ')).indexOf(q) >= 0;
      return r.tipo === seccion[0];
    });
    var vivas = base.filter(function (r) { return q || r.estado !== 'Archivada'; });
    var porFamilia = !q && seccion[0] === 'Cóctel' && vivas.some(propio);
    var opciones = [['', porFamilia ? 'Todos' : 'Todas']];
    if (!q && seccion[0] === 'Producción' && vivas.some(esPrebatch)) opciones.push(['p:', 'Prebatch']);
    if (porFamilia) {
      ['Aterciopelados', 'Fluidos', 'Clarificados', 'Otros'].forEach(function (f) {
        if (vivas.some(function (r) { return propio(r) && familia(r) === f; })) opciones.push(['f:' + f, f]);
      });
    }
    vivas.forEach(function (r) {
      if (porFamilia && propio(r)) return;
      if (r.coleccion && !opciones.some(function (o) { return o[0] === 'c:' + r.coleccion; })) opciones.push(['c:' + r.coleccion, r.coleccion]);
    });
    var varias = opciones.length > (porFamilia ? 1 : 2);
    if (!varias) opciones = [];
    if (!opciones.some(function (o) { return o[0] === filtro; })) filtro = '';

    var visibles = vivas.filter(function (r) {
      if (filtro === 'p:') return esPrebatch(r);
      if (filtro.slice(0, 2) === 'c:') return r.coleccion === filtro.slice(2);
      if (porFamilia) return propio(r) && (!filtro || familia(r) === filtro.slice(2));
      return true;
    }).sort(porNombre);

    if (q) zona.appendChild(el('p', { 'class': 'sub', texto: visibles.length + ' en todo el libro' }));
    else if (seccion[0] !== 'Cóctel') zona.appendChild(el('p', { 'class': 'sub', texto: seccion[2] }));
    zona.appendChild(el('div', { 'class': 'pildoras' }, opciones.map(function (o) {
      return el('button', { texto: o[1], 'aria-pressed': String(filtro === o[0]), onclick: function () { filtro = o[0]; contenido(zona, seccion); } });
    })));
    if (!visibles.length) {
      var nada = gn.vacio(q ? 'No lo encuentro' : 'Todavía no hay nada', q ? 'Pruebe con una botella.' : 'Añada la primera ficha.');
      if (soyDueno()) nada.appendChild(el('button', { 'class': 'btn', texto: 'Añadir ficha', onclick: function () { ir({ p: 'editar', tipo: seccion[0] }); } }));
      zona.appendChild(nada);
      return;
    }
    zona.appendChild(rejilla(visibles, q || (!porFamilia && varias && !filtro) ? 'coleccion' : ''));
  }
  var CAMPOS_BUSQUEDA = ['autor', 'origen', 'nombre', 'coleccion', 'resumen', 'tecnica', 'ingredientes', 'botella', 'garnish', 'notas'];

  // ---------- Ficha ----------
  var CANTIDAD = /^((?:≈ ?)?\d+(?:[.,]\d+)?(?: ?[-–\/] ?\d+(?:[.,]\d+)?)?(?: ?(?:ml|cl|l|g|gr|kg|dash(?:es)?|gotas?|hojas?|unidad(?:es)?|cargas?)(?![a-záéíóúñ]))?)\s+(.+)$/i;
  function lineas(t) { return (t || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }
  function bloque(titulo, nodo) { return el('div', { 'class': 'bloque' }, [el('h3', { texto: titulo }), nodo]); }
  function ingredientes(t) {
    return el('div', {}, lineas(t).map(function (l) {
      if (/:$/.test(l)) return el('div', { 'class': 'fila titulo', texto: l });
      var m = CANTIDAD.exec(l);
      if (!m) return el('div', { 'class': 'fila sola' }, [el('span', { texto: l })]);
      return el('div', { 'class': 'fila' }, [el('b', { texto: m[1] }), el('span', { texto: m[2] })]);
    }));
  }
  function pasos(t, r) {
    return el('ol', {}, lineas(t).map(function (l) {
      var como = r ? window.detalle.explica(l, r) : '';
      return el('li', {}, [el('div', {}, [el('span', { texto: l }), como ? el('small', { 'class': 'como', texto: como }) : null])]);
    }));
  }
  function pares(lista_) {
    return el('div', {}, lista_.map(function (p) { return el('div', { 'class': 'par' }, [el('span', { texto: p[0] }), el('span', { texto: p[1] })]); }));
  }

  function bloquesPrebatch(r) {
    var p = window.prebatch.prebatch(r, function (nombre) {
      return registros.filter(function (x) { return x.tipo === 'Producción' && window.calculo.normal(x.nombre) === window.calculo.normal(nombre); })[0];
    });
    if (!p) return [];
    function n(v) { return String(Math.round(v * 10) / 10).replace('.', ',') + ' ml'; }
    if (p.tipo === 'no') return [bloque('Prebatch', el('p', { 'class': 'ayuda', texto: p.motivo }))];
    var filas = p.lineas.map(function (x) { return el('div', { 'class': 'fila' }, [el('b', { texto: n(x.ml) }), el('span', { texto: x.nombre })]); });
    var resumen = 'Por copa ' + n(p.porCopa) + ' · salen ' + p.copas + ' copas' + (p.sobran ? ' y sobran ' + n(p.sobran) : '') + '.';
    if (p.tipo === 'propio') {
      return [bloque('Prebatch de 750 ml', el('div', {}, [el('p', { 'class': 'ayuda', texto: 'Es «' + p.nombre + '». ' + resumen + ' Se elabora como indica su ficha y se monta como arriba.' })].concat(filas)))];
    }
    return [bloque('Prebatch de 750 ml', el('div', {}, [el('p', { 'class': 'ayuda', texto: resumen + ' ' + p.guardar })].concat(filas,
      p.alServir.concat(p.gas).length ? [el('p', { 'class': 'ayuda', texto: 'Fuera de la botella, al servir: ' + p.alServir.concat(p.gas).join(', ') + '.' })] : []))),
      bloque('Montaje con prebatch', pasos(p.pasos.join('\n')))];
  }

  // Todo lo que hay que producir para un cóctel: lo que nombra su receta, lo que eso pide a su vez
  // y lo apuntado a su número o a su nombre.
  function produccionesDe(r) {
    var ctx = window.calculo.contexto(herramientas.datos()), salen = [], vistas = {};
    function meter(p) {
      if (p && p.tipo === 'Producción' && p.estado !== 'Archivada' && !vistas[p.id]) { vistas[p.id] = true; salen.push(p); }
    }
    function pide(x) {
      lineas(x.ingredientes).forEach(function (l) {
        var linea = window.calculo.parsearLinea(l);
        if (!linea || linea.encabezado) return;
        var ref = window.calculo.resolver(linea.nombre, ctx);
        if (ref && ref.receta) meter(buscar(ref.receta));
      });
    }
    pide(r);
    var numero = numeroCarta(r), nombre = window.calculo.normal(r.nombre);
    registros.filter(function (p) { return p.coleccion === r.coleccion; }).forEach(function (p) {
      var de = window.calculo.normal(p.resumen);
      var porNumero = numero && Number((/^(\d{1,2}) /.exec(de) || [])[1]) === Number(numero);
      if (porNumero || de === nombre || de.indexOf(nombre + ' · ') === 0 || (' ' + de).slice(-nombre.length - 9) === ' para el ' + nombre) meter(p);
    });
    for (var i = 0; i < salen.length; i++) pide(salen[i]);
    return salen;
  }

  function bloqueProducciones(r) {
    var todas = produccionesDe(r);
    if (!todas.length) return null;
    return bloque('Prebatch y producciones', el('div', {}, todas.map(function (p) {
      return el('article', { 'class': 'produccion' }, [
        el('h4', { texto: p.nombre }),
        Number(p.rinde) > 0 ? el('p', { 'class': 'serie', texto: 'Sale ' + String(p.rinde).replace('.', ',') + ' ' + (p.rinde_unidad || '') }) : null,
        ingredientes(p.ingredientes),
        p.pasos ? pasos(p.pasos, p) : null,
        p.alergenos ? el('p', { 'class': 'ayuda', texto: 'Alérgenos: ' + p.alergenos }) : null,
        p.notas ? el('p', { 'class': 'ayuda', texto: p.notas }) : null,
        el('button', { 'class': 'btn borde mini', type: 'button', texto: 'Abrir su ficha', onclick: function () {
          ir({ p: 'ficha', tipo: p.tipo, id: p.id });
        } })
      ]);
    })));
  }

  // El PDF para presentar va cifrado como las fotos; su referencia es una línea de «Datos» que no se enseña.
  var PRESENTACION = /^Presentación: *(cifrada:\S+)$/;
  function bloquePresentacion(r) {
    var ref = lineas(r.datos).map(function (l) { return (PRESENTACION.exec(l) || [])[1]; }).filter(Boolean)[0];
    if (!ref) return null;
    var nombre = r.nombre.replace(/[\/:*?"<>|]+/g, ' ').trim() + '.pdf';
    var zona = el('div', {}, [el('p', { 'class': 'ayuda', texto: 'Preparando el PDF…' })]);
    // Se descifra al abrir la ficha: así el toque en el botón abre o comparte al momento (el iPhone lo exige).
    window.servidor.adjunto(ref).then(function (pdf) {
      var url = URL.createObjectURL(pdf), archivo = new File([pdf], nombre, { type: 'application/pdf' });
      var botones = el('div', { 'class': 'botones presentacion' });
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
        botones.appendChild(el('button', { 'class': 'btn claro', type: 'button', texto: 'Compartir PDF', onclick: function () {
          navigator.share({ files: [archivo] }).catch(function (e) { if (e.name !== 'AbortError') avisar('No se pudo compartir: use «Abrir PDF».'); });
        } }));
      }
      botones.appendChild(el('a', { 'class': 'btn borde', href: url, target: '_blank', rel: 'noopener', download: nombre, texto: 'Abrir PDF' }));
      zona.replaceChildren(botones);
    }).catch(function () { zona.replaceChildren(el('p', { 'class': 'ayuda', texto: 'No se pudo cargar el PDF. Vuelva a abrir la ficha con conexión.' })); });
    return bloque('PDF para presentar', zona);
  }

  function ficha(r) {
    apuntar('ficha', r.nombre);
    var archivo = el('input', { type: 'file', accept: 'image/*', hidden: '' });
    archivo.addEventListener('change', function () { if (archivo.files[0]) enviarFoto(r, archivo.files[0]); });
    var botones = [
      el('button', { 'class': 'btn claro mini', texto: 'Modo servicio', onclick: function () { tal.servicio(r); } }),
      soyDueno() ? el('button', { 'class': 'btn borde mini', texto: 'PDF', onclick: function () { comp.pdf(r, ajustes.email); } }) : null,
      el('button', { 'class': 'btn borde mini', texto: 'Editar', onclick: function () { ir({ p: 'editar', tipo: r.tipo, id: r.id }); } }),
      el('button', { 'class': 'btn borde mini', texto: r.foto ? 'Cambiar foto' : 'Añadir foto', onclick: function () { archivo.click(); } }),
      el('button', { 'class': 'btn borde mini', texto: 'Duplicar', onclick: function () { ir({ p: 'editar', tipo: r.tipo, copiaDe: r.id }); } })
    ];
    var volver = el('button', { 'class': 'redondo volver', type: 'button', texto: '←', 'aria-label': 'Volver', onclick: function () {
      var y = volverY;
      ir(vista.desde === 'favoritos' ? { p: 'favoritos', tipo: 'Cóctel' } : { p: 'lista', tipo: r.tipo });
      window.scrollTo(0, y);
    } });
    var cab = el('section', { 'class': 'cabecera' }, [volver, gn.corazon(r)]);
    pintarFoto(cab, r);
    app.appendChild(cab);
    var veces = gn.hechos(r);
    var numero = r.tipo === 'Cóctel' && propio(r) && numeroCarta(r);
    var serie = numero ? ['Expediente Nº ' + ('00' + numero).slice(-3), familia(r) === 'Otros' ? '' : familia(r)] : [r.coleccion];
    app.appendChild(el('div', { 'class': 'titulo-ficha' }, [
      el('span', { 'class': 'serie', texto: [r.secreta ? 'Secreta' : ''].concat(serie, r.estado === 'Vigente' ? '' : r.estado).filter(Boolean).join(' · ') }),
      medir(el('h1', { texto: r.nombre }), r.nombre),
      el('p', { texto: [r.tecnica || r.resumen, veces ? 'montado ' + veces + (veces === 1 ? ' vez' : ' veces') : ''].filter(Boolean).join(' · ') })
    ]));
    var montar = gn.coctel(r) && r.pasos ? el('button', { 'class': 'grande', type: 'button', texto: 'Montar paso a paso', onclick: function () { gn.montar(r); } }) : null;
    var acciones = el('div', { 'class': 'botones' }, botones);

    var izq = el('div'), der = el('div');
    if (r.ingredientes) izq.appendChild(bloque(r.tipo === 'Producción' ? 'Cantidades' : r.tipo === 'Método' ? 'Qué se necesita' : 'Receta', gn.coctel(r) ? gn.receta(r) : ingredientes(r.ingredientes)));
    if (montar) izq.appendChild(montar);
    var presentacion = bloquePresentacion(r);
    if (presentacion) izq.appendChild(presentacion);
    var servicio = [['Vaso', r.vaso], ['Hielo', r.hielo], ['Garnish', r.garnish], ['Alérgenos', r.alergenos]].filter(function (p) { return p[1]; });
    if (servicio.length) izq.appendChild(bloque('Servicio', el('div', { 'class': 'chapas' }, servicio.map(function (p) {
      return el('div', { 'class': p[0] === 'Alérgenos' ? 'chapa alergia' : 'chapa' }, [el('small', { 'class': 'serie', texto: p[0] }), el('span', { texto: p[1] })]);
    }))));
    var producir = r.tipo === 'Cóctel' || r.tipo === 'Propuesta' ? bloqueProducciones(r) : null;
    if (producir) izq.appendChild(producir);
    var razones = window.porque.explicar(r);
    if (razones.length) der.appendChild(bloque('Por qué se hace así', el('div', { 'class': 'porques' }, razones.map(function (x) {
      return el('details', {}, [el('summary', { texto: x.titulo }), el('p', { 'class': 'texto', texto: x.texto }),
        el('p', { 'class': 'nunca', texto: 'Nunca hagas esto' }), el('ul', { 'class': 'nuncas' }, x.nunca.map(function (n) { return el('li', { texto: n }); }))]);
    }))));
    var sabor = lab.balance(r);
    if (sabor) der.appendChild(sabor);
    var grande = lab.lote750(r);
    if (grande) izq.appendChild(grande);
    var datos = lineas(r.datos).filter(function (l) { return !PRESENTACION.test(l); }).map(function (l) {
      var i = l.indexOf(':');
      return i > 0 ? [l.slice(0, i), l.slice(i + 1).trim()] : ['', l];
    });
    if (r.tecnica && r.resumen) datos.unshift(['Descripción', r.resumen]);
    if (datos.length) izq.appendChild(bloque('Datos', pares(datos)));
    var esCoctel = r.tipo === 'Cóctel' || r.tipo === 'Propuesta';
    var previo = window.detalle.antes(r, esCoctel ? produccionesDe(r).map(function (p) { return p.nombre; }) : []);
    if (previo.length && r.pasos) der.appendChild(bloque('Antes de empezar', pares(previo)));
    if (r.pasos) der.appendChild(bloque(esCoctel ? 'Montaje paso a paso' : 'Elaboración paso a paso', pasos(r.pasos, r)));
    if (r.botella) der.appendChild(bloque('Prebatch de 750 ml', ingredientes(r.botella)));
    if (r.pasos_botella) der.appendChild(bloque('Montaje con prebatch', pasos(r.pasos_botella, r)));
    bloquesPrebatch(r).forEach(function (b) { der.appendChild(b); });
    if (r.notas) der.appendChild(bloque('Notas', el('div', { 'class': 'texto', texto: r.notas })));
    var aparatos = tal.textoEquipo(r.equipo);
    if (r.trabajo_min || r.espera_min) aparatos.push(['Tiempos', [r.trabajo_min ? 'trabajo ' + r.trabajo_min + ' min' : '', r.espera_min ? 'espera ' + r.espera_min + ' min' : ''].filter(Boolean).join(' · ')]);
    if (aparatos.length) der.appendChild(bloque('Equipo y tiempos', pares(aparatos)));
    var origen = r.origen === 'Profesional' ? '' : r.origen;
    if (origen || r.autor || r.enlace) {
      var procede = el('div', {}, [pares([['Origen', origen], ['Autor', r.autor]].filter(function (p) { return p[1]; }))]);
      if (/^https?:\/\//.test(r.enlace || '')) procede.appendChild(el('p', { 'class': 'ayuda' }, [el('a', { href: r.enlace, target: '_blank', rel: 'noopener noreferrer', texto: 'Ver la receta original' })]));
      izq.appendChild(bloque('Procedencia', procede));
    }
    var avisoAlergenos = lab.alergenos(r), escalar = lab.escalado(r), lotes = lab.lotes(r);
    if (avisoAlergenos) izq.appendChild(avisoAlergenos);
    if (escalar) izq.appendChild(escalar);
    if (lotes) der.appendChild(lotes);
    if (!soyDueno()) acciones.querySelectorAll('button').forEach(function (b) { if (b.textContent !== 'Modo servicio') b.remove(); });
    app.appendChild(el('div', { 'class': 'ficha' }, [izq, der]));
    app.appendChild(el('div', { 'class': 'acciones-ficha' }, [acciones, archivo]));
  }

  function subirDeBloque(r, archivo) {
    return new Promise(function (bien, mal) { enviarFoto(r, archivo, bien, mal); });
  }

  function enviarFoto(r, archivo, bien, mal) {
    var url = URL.createObjectURL(archivo), img = new Image();
    img.onload = function () {
      var k = Math.min(1, 1400 / Math.max(img.width, img.height));
      var lienzo = el('canvas');
      lienzo.width = Math.round(img.width * k); lienzo.height = Math.round(img.height * k);
      lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
      URL.revokeObjectURL(url);
      var datos = lienzo.toDataURL('image/jpeg', 0.82);
      avisar('Subiendo la foto…', true);
      llamar('subirFoto', r.id, datos).then(function (nuevo) {
        fotos[nuevo.foto] = datos;
        sustituir(nuevo);
        avisar('Foto guardada.');
        if (vista.p === 'ficha' && vista.id === nuevo.id) pintar();
        if (bien) bien();
      }, mal || fallo);
    };
    img.onerror = function () { if (mal) mal(new Error('no es una foto')); else avisar('Ese archivo no se puede leer como foto.', true); };
    img.src = url;
  }

  function sustituir(nuevo) {
    var i = registros.map(function (r) { return r.id; }).indexOf(nuevo.id);
    if (i < 0) registros.push(nuevo); else registros[i] = nuevo;
  }

  // ---------- Editar ----------
  function editar(r) {
    var origen = r || (vista.copiaDe ? buscar(vista.copiaDe) : null);
    var inicial = {};
    if (origen) for (var k in origen) inicial[k] = origen[k];
    if (!r) {
      inicial.id = '';
      inicial.nombre = origen ? origen.nombre + ' (copia)' : '';
      inicial.tipo = vista.tipo || 'Propuesta';
      inicial.estado = 'Idea';
    }
    var base = r ? r.actualizado : '';
    var campos = {};
    function campo(clave, etiqueta, ayuda, tipo, opciones) {
      var n;
      if (opciones) n = el('select', {}, opciones.map(function (o) { return el('option', { value: o, texto: clave === 'tipo' && o === 'Propuesta' ? 'Ideas' : o }); }));
      else if (tipo === 'area') n = el('textarea');
      else n = el('input', { type: 'text' });
      n.id = 'f_' + clave;
      var v = inicial[clave];
      if (clave === 'secreta') v = v === true || v === 'Sí' ? 'Sí' : 'No';
      n.value = v === null || v === undefined ? '' : String(v);
      n.addEventListener('input', function () { sucio = true; });
      campos[clave] = n;
      return el('div', {}, [el('label', { 'for': 'f_' + clave, texto: etiqueta }), ayuda ? el('small', { texto: ayuda }) : null, n]);
    }
    var guardarBtn = el('button', { 'class': 'btn', texto: 'Guardar', type: 'submit' });
    var equipo = tal.editorEquipo(inicial.equipo, function () { sucio = true; });
    var form = el('form', { 'class': 'formulario' }, [
      el('h2', { texto: r ? 'Editar ficha' : 'Crear ficha' }),
      campo('nombre', 'Nombre'),
      el('div', { 'class': 'dos' }, [
        campo('tipo', 'Sección', null, null, SECCIONES.map(function (s) { return s[0]; })),
        campo('estado', 'Estado', null, null, ESTADOS),
        campo('coleccion', 'Colección o casa'),
        campo('tecnica', 'Técnica'),
        campo('secreta', 'Secreta (solo usted)', null, null, ['No', 'Sí'])
      ]),
      campo('resumen', 'Descripción corta'),
      campo('ingredientes', 'Ingredientes', 'Uno por línea, con la cantidad delante: 60 ml Ron', 'area'),
      campo('pasos', 'Elaboración', 'Un paso por línea', 'area'),
      el('h3', { texto: 'Servicio' }),
      el('div', { 'class': 'dos' }, [campo('vaso', 'Vaso'), campo('hielo', 'Hielo'), campo('garnish', 'Garnish'), campo('alergenos', 'Alérgenos')]),
      el('div', { 'class': 'dos' }, [campo('rinde', 'Rinde (cantidad que sale)'), campo('rinde_unidad', 'Unidad del rinde', null, null, ['', 'ml', 'g'])]),
      el('h3', { texto: 'Procedencia' }),
      el('div', { 'class': 'dos' }, [campo('origen', 'Origen', null, null, ['', 'Mía', 'Equipo', 'Profesional', 'Libro']), campo('autor', 'Autor o casa')]),
      campo('enlace', 'Enlace (si viene de internet)'),
      el('h3', { texto: 'Equipo y tiempos' }),
      el('div', { 'class': 'dos' }, [campo('trabajo_min', 'Trabajo (minutos)'), campo('espera_min', 'Espera o reposo (minutos)')]),
      equipo.nodo,
      el('h3', { texto: 'Prebatch' }),
      campo('botella', 'Botella', 'Un ingrediente por línea', 'area'),
      campo('pasos_botella', 'Montaje con prebatch', 'Un paso por línea', 'area'),
      el('h3', { texto: 'Más' }),
      campo('datos', 'Datos', 'Una línea por dato: Rinde: 700 ml', 'area'),
      campo('notas', 'Notas', null, 'area'),
      el('div', { 'class': 'barra' }, [
        el('button', { 'class': 'btn borde', texto: 'Cancelar', type: 'button', onclick: function () {
          ir(r ? { p: 'ficha', tipo: r.tipo, id: r.id } : { p: 'lista', tipo: inicial.tipo });
        } }),
        guardarBtn
      ])
    ]);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var datos = { id: inicial.id || '' };
      for (var c in campos) datos[c] = campos[c].value;
      datos.equipo = equipo.valor();
      if (!datos.nombre.trim()) { avisar('Ponga un nombre.'); campos.nombre.focus(); return; }
      guardarBtn.disabled = true; guardarBtn.textContent = 'Guardando…';
      llamar('guardar', datos, base).then(function (res) {
        sustituir(res.registro);
        sucio = false;
        apuntar('cambio', res.registro.nombre);
        ir({ p: 'ficha', tipo: res.registro.tipo, id: res.registro.id });
        if (res.aviso) avisar(res.aviso, true);
        else if (res.conflicto) avisar('Guardado. La ficha había cambiado en otro dispositivo: la versión anterior queda en el historial.', true);
        else avisar('Guardado.');
      }, function (e) {
        guardarBtn.disabled = false; guardarBtn.textContent = 'Guardar';
        fallo(e);
      });
    });
    app.appendChild(form);
  }

  // ---------- Ajustes ----------
  function descargar() {
    llamar('exportar').then(function (copia) {
      var url = URL.createObjectURL(new Blob([JSON.stringify(copia, null, 1)], { type: 'application/json' }));
      var a = el('a', { href: url, download: 'fibonacci-copia-' + copia.fecha.slice(0, 10) + '.json' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      avisar('Copia descargada: ' + copia.recetas.length + ' fichas.');
    }, fallo);
  }

  function panelAccesos() {
    var lista = el('div', {}, [el('p', { 'class': 'ayuda', texto: 'Cargando…' })]);
    var COMO = { entrada: 'Entró', ficha: 'Abrió', guia: 'Consultó en la guía', cambio: 'Cambió' };
    llamar('accesos').then(function (filas) {
      lista.textContent = '';
      if (!filas.length) lista.appendChild(el('p', { 'class': 'ayuda', texto: 'Todavía no ha entrado nadie más que usted.' }));
      filas.forEach(function (x) {
        lista.appendChild(el('div', { 'class': 'par' }, [
          el('span', { texto: new Date(x.momento).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }),
          el('span', { texto: x.correo + ' · ' + (COMO[x.accion] || x.accion) + (x.detalle ? ' · ' + x.detalle : '') })]));
      });
    }, function (e) { lista.textContent = ''; lista.appendChild(el('p', { 'class': 'ayuda', texto: e.message })); });
    return el('div', { 'class': 'panel' }, [el('h3', { texto: 'Quién usa la app' }), lista]);
  }

  function pantallaAjustes() {
    var zona = el('div', { 'class': 'formulario' }, [
      el('h2', { texto: 'Ajustes' }),
      el('div', { 'class': 'panel' }, [
        el('h3', { texto: 'Su cuenta' }),
        el('p', { texto: ajustes.email || '' }),
        el('button', { 'class': 'btn mini', texto: 'Cerrar sesión', onclick: function () {
          servidor.salir().then(function () { registros = []; acceso(); });
        } })
      ]),
      soyDueno() ? el('div', { 'class': 'panel' }, [
        el('h3', { texto: 'Copia en Drive' }),
        el('p', { texto: 'Descarga todo en un archivo y guárdelo en su Drive de vez en cuando.' }),
        el('button', { 'class': 'btn mini', texto: 'Descargar copia', onclick: descargar })
      ]) : null,
      soyDueno() ? gn.panelFotos(subirDeBloque) : null,
      soyDueno() ? comp.equipo() : null,
      soyDueno() ? panelAccesos() : null,
      soyDueno() ? comp.notion() : null
    ]);
    app.appendChild(zona);
  }

  // ---------- Arranque ----------
  function aplicar(res) {
    registros = res.registros; ajustes = res.ajustes;
    extra = { ingredientes: res.ingredientes || [], vinculos: res.vinculos || [], lotes: res.lotes || [], guia: res.guia || [], ofertas: res.ofertas || [], higiene: res.higiene || [] };
  }
  function recargarSinPintar() { return llamar('sincronizar').then(aplicar); }
  function recargar() {
    return recargarSinPintar().then(function () { var y = window.scrollY; pintar(); window.scrollTo(0, y); });
  }
  var herramientas = {
    el: el, avisar: avisar, fallo: fallo, ir: ir, llamar: llamar, recargar: recargar, recargarSinPintar: recargarSinPintar,
    datos: function () { return { recetas: registros, ingredientes: extra.ingredientes, vinculos: extra.vinculos, lotes: extra.lotes, guia: extra.guia, ofertas: extra.ofertas, higiene: extra.higiene }; }
  };
  herramientas.dueno = soyDueno;
  lab = window.laboratorio(herramientas);
  tal = window.taller(herramientas);
  comp = window.compartir(herramientas);
  gn = window.gnomo(herramientas);

  function sincronizar(aMano) {
    return llamar('sincronizar').then(function (res) {
      aplicar(res);
      if (['lista', 'ficha'].indexOf(vista.p) >= 0 && !document.querySelector('.servicio, .cocina') && (aMano || res.cambios)) pintar();
      if (res.aviso) avisar(res.aviso, true);
      else if (res.pendientes) avisar('Quedan ' + res.pendientes + ' por sincronizar.', true);
      else if (aMano) avisar('Todo al día.');
    }, function (e) { if (aMano) pintar(); fallo(e); });
  }

  document.getElementById('marca').addEventListener('click', function () { texto = ''; filtro = ''; ir({ p: 'lista', tipo: 'Cóctel' }); });
  document.getElementById('nueva').addEventListener('click', function () {
    var tipo = SECCIONES.some(function (s) { return s[0] === vista.tipo; }) ? vista.tipo : 'Propuesta';
    ir({ p: 'editar', tipo: tipo });
  });
  document.getElementById('irAjustes').addEventListener('click', function () { ir({ p: 'ajustes', tipo: vista.tipo }); });
  window.addEventListener('beforeunload', function (e) { if (sucio) { e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('popstate', function (e) {
    if (servidor.haySesion()) ir(e.state && e.state.p ? e.state : { p: 'lista', tipo: 'Cóctel' }, true);
  });

  // ---------- Acceso ----------
  var CORREO = 'recetario.correo';
  var DUENO = /#dueno=([0-9a-f]{64})\s*$/;
  function recordado() { try { return window.localStorage.getItem(CORREO) || ''; } catch (e) { return ''; } }
  function recordar(v) { try { window.localStorage.setItem(CORREO, v); } catch (e) { /* sin almacén no se recuerda */ } }

  // Por defecto se entra con un enlace que llega al correo; la contraseña queda como segunda vía.
  function acceso(conClave, mensaje) {
    sucio = false;
    document.body.classList.add('fuera');
    gn.cerrar();
    document.getElementById('abajo').hidden = true;
    app.textContent = '';
    var correo = el('input', { type: 'email', autocomplete: 'username', placeholder: 'Correo', 'aria-label': 'Correo' });
    correo.value = recordado();
    var clave = el('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Contraseña', 'aria-label': 'Contraseña' });
    var principal = el('button', { 'class': 'btn claro', type: 'submit', texto: 'Entrar' });
    var crear = el('button', { 'class': 'btn borde', type: 'button', texto: 'Crear acceso' });
    var cambiar = el('button', { 'class': 'otra', type: 'button', texto: conClave ? 'Sin contraseña' : 'Con contraseña' });
    var pegado = el('input', { type: 'url', autocomplete: 'off', placeholder: 'Pegar enlace', 'aria-label': 'Enlace del correo' });
    var nota = el('p', { 'class': 'nota', role: 'status' });
    function listo(v) { principal.disabled = crear.disabled = pegado.disabled = !v; }
    function decir(m) { nota.textContent = m; nota.scrollIntoView({ block: 'center' }); }
    function mal(e) { listo(true); decir(e.message); }
    var campos = conClave ? [correo, clave, nota, principal, crear, cambiar] : [correo, nota, principal, cambiar];
    var form = el('form', { 'class': 'acceso' }, campos);
    cambiar.addEventListener('click', function () { acceso(!conClave); });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var quien = correo.value.trim();
      if (!quien) { decir('Falta el correo.'); return; }
      recordar(quien);
      listo(false);
      if (conClave) { nota.textContent = 'Entrando…'; servidor.entrar(quien, clave.value).then(arrancar, mal); return; }
      decir('Enviando…');
      servidor.enviarEnlace(quien).then(function () {
        listo(true);
        if (!pegado.parentNode) form.insertBefore(pegado, cambiar);
        decir('Revise su correo.');
      }, mal);
    });
    // En el icono del iPhone el correo abre otro navegador: se copia el enlace y se pega aquí.
    pegado.addEventListener('input', function () {
      if (!/^\s*https:\/\/\S+token=\S+/.test(pegado.value)) return;
      listo(false); decir('Entrando…');
      servidor.entrarConPegado(pegado.value).then(arrancar, mal);
    });
    // El enlace personal del dueño también vale pegado en la casilla del correo (icono del iPhone).
    correo.addEventListener('paste', function (ev) {
      var m = DUENO.exec((ev.clipboardData && ev.clipboardData.getData('text')) || '');
      if (!m) return;
      ev.preventDefault();
      listo(false); decir('Entrando…');
      servidor.entrarComoDueno(m[1]).then(arrancar, mal);
    });
    crear.addEventListener('click', function () {
      if (!correo.value.trim()) { decir('Falta su correo.'); return; }
      if (clave.value.length < 10) { decir('La contraseña tiene ' + clave.value.length + ' caracteres: necesita 10 o más.'); return; }
      listo(false); decir('Creando…');
      servidor.crear(correo.value.trim(), clave.value).then(function (dentro) {
        if (dentro) return arrancar();
        listo(true);
        decir('Le hemos enviado un correo. Pulse el enlace (puede abrir una página en blanco o con error: es normal), vuelva aquí y pulse Entrar.');
      }, mal);
    });
    app.appendChild(el('section', { 'class': 'portada alta' }, [titulo(), form]));
    if (mensaje) decir(mensaje);
  }

  function arrancar() {
    document.body.classList.remove('fuera');
    app.textContent = '';
    app.appendChild(el('p', { 'class': 'cargando', texto: 'Abriendo el libro…' }));
    return llamar('arrancar').then(function (res) {
      aplicar(res);
      if (servidor.conservar) servidor.conservar();
      ultimoApunte = '';
      apuntar('entrada', navigator.userAgent.replace(/^Mozilla\/5\.0 \(([^)]*)\).*$/, '$1'));
      vista = { p: 'lista', tipo: 'Cóctel', id: '' };
      pintar();
      if (!registros.length) avisar('No hay fichas visibles para esta cuenta.', true);
    }, function (e) {
      if (e.codigo === 'sesion') return acceso(false, e.message);
      app.textContent = '';
      app.appendChild(el('div', { 'class': 'vacio' }, [el('p', { texto: 'No se ha podido abrir: ' + e.message }),
        el('button', { 'class': 'btn', texto: 'Reintentar', onclick: arrancar })]));
    });
  }

  // Al volver a la app se traen los cambios hechos en otro dispositivo.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && servidor.haySesion() && ['lista', 'ficha'].indexOf(vista.p) >= 0 && !document.querySelector('.servicio, .cocina')) sincronizar(false);
  });

  var enlace = /^#ver=([0-9a-f]{64})$/.exec(window.location.hash);
  // Vuelta desde el enlace del correo: la sesión viene en la dirección, que se borra al momento.
  var vuelta = /^#(access_token|error)=/.test(window.location.hash) ? window.location.hash : '';
  var dueno = DUENO.exec(window.location.hash);
  if (vuelta || dueno) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  if (enlace) comp.recibida(app, enlace[1]);
  else if (servidor.haySesion()) arrancar();
  else if (dueno) servidor.entrarComoDueno(dueno[1]).then(arrancar, function (e) { acceso(false, e.message); });
  else if (vuelta) servidor.entrarConFragmento(vuelta).then(arrancar, function (e) { acceso(false, e.message); });
  else acceso();
})();
