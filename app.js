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
    if (nueva.p !== vista.p && nueva.p !== 'ficha' && vista.p !== 'ficha') texto = '';
    // Desde cualquier enlace (guía, taller…), otra ficha se abre con copas y casillas a cero.
    if (nueva.p === 'ficha' && !sinHistoria && nueva.id !== vista.id) gn.abrir(nueva);
    vista = nueva;
    if (!sinHistoria) window.history.pushState(nueva, '');
    pintar();
    window.scrollTo(0, 0);
  }

  var ultimaSeccion = 'Cóctel';
  // Biblioteca: todas las secciones a un toque, en una fila que se desliza.
  function segmentos(actual) {
    return el('nav', { 'class': 'segmentos', 'aria-label': 'Secciones de la biblioteca' }, SECCIONES.map(function (s) {
      return el('button', { type: 'button', texto: s[1], 'aria-current': String(actual === s[0]), onclick: function () { filtro = ''; texto = ''; ultimaSeccion = s[0]; ir({ p: 'lista', tipo: s[0] }); } });
    }).concat([el('button', { type: 'button', texto: 'Guía', 'aria-current': String(actual === 'Guía'), onclick: function () { ir({ p: 'guia', tipo: 'Guía' }); } })]));
  }
  function pintar() {
    app.textContent = '';
    tal.cerrarServicio();
    gn.cerrar();
    document.body.classList.toggle('equipo', !soyDueno());
    var soloDueno = ['editar', 'ofertas', 'insumos', 'insumo', 'editarEntrada'];
    if (!soyDueno() && soloDueno.indexOf(vista.p) >= 0) vista = { p: 'carta', tipo: 'Cóctel', id: '' };
    if (sinConexion && vista.p === 'editar') { avisar('Sin conexión no se puede editar.'); vista = vista.id ? { p: 'ficha', tipo: vista.tipo, id: vista.id } : { p: 'lista', tipo: 'Cóctel' }; }
    gn.barra(vista);
    if (vista.p === 'carta') return carta();
    if (vista.p === 'buscar') return pantallaBuscar();
    if (vista.p === 'turno') { var t = el('main', { 'class': 'plena' }); app.appendChild(t); return gn.turno(t, vista); }
    if (vista.p === 'favoritos') return favoritos();
    if (vista.p === 'recientes') return recientes();
    if (vista.p === 'taller') return tal.inicio(app);
    if (vista.p === 'calculadoras') return tal.calculadoras(app);
    if (vista.p === 'planificar') return tal.planificar(app);
    if (vista.p === 'ofertas') return tal.ofertas(app);
    if (vista.p === 'higiene') return tal.higiene(app);
    if (vista.p === 'guia') { app.appendChild(segmentos('Guía')); return tal.guia(app); }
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
    var zona = el('main');
    ultimaSeccion = seccion[0];
    var entrada = el('input', { type: 'search', placeholder: 'Filtrar ' + seccion[1].toLowerCase() + '…', 'aria-label': 'Filtrar', value: texto, enterkeyhint: 'search' });
    entrada.addEventListener('input', function () { texto = entrada.value; contenido(zona, seccion); });
    app.appendChild(segmentos(seccion[0]));
    app.appendChild(el('section', { 'class': 'titular' }, [el('h1', { texto: seccion[1] }), el('p', { texto: cuantas(seccion[0]) + ' · ' + seccion[2] })]));
    app.appendChild(el('div', { 'class': 'buscar' }, [entrada]));
    app.appendChild(zona);
    contenido(zona, seccion);
  }

  // ---------- Carta: la pantalla de servicio ----------
  // Lista compacta (número, nombre, técnica y vaso) en vez de fotos: se lee de un vistazo y se abre de un toque.
  function abrirFicha(r) {
    volverY = window.scrollY;
    gn.visto(r); gn.abrir(r);
    ir({ p: 'ficha', tipo: r.tipo, id: r.id, vuelta: vista });
  }
  function filaReceta(r, conNumero) {
    var numero = numeroCarta(r);
    var sub = r.tipo === 'Cóctel' || r.tipo === 'Propuesta' ? [r.tecnica, r.vaso].filter(Boolean).join(' · ') : (r.resumen || r.tecnica || '');
    var falta = r.tipo !== 'Método' && !String(r.alergenos || '').trim();
    return el('div', { 'class': 'fila-receta' }, [
      el('button', { type: 'button', 'class': 'abre', onclick: function () { abrirFicha(r); } }, [
        conNumero && numero ? el('span', { 'class': 'n', texto: ('0' + numero).slice(-2) }) : el('span', { 'class': 'n tipo', texto: { 'Cóctel': 'C', 'Propuesta': 'I', 'Producción': 'P', 'Método': 'M' }[r.tipo] || '' }),
        el('span', { 'class': 'que' }, [el('b', { texto: r.nombre }), el('small', { texto: [sub, r.estado === 'Vigente' ? '' : r.estado, falta ? 'alérgenos sin verificar' : ''].filter(Boolean).join(' · ') })])
      ]),
      gn.coctel(r) ? botonServicio(r) : null, gn.coctel(r) ? gn.botonMas(r, vista) : null]);
  }
  function filas(lista_, conNumero) { return el('div', { 'class': 'filas' }, lista_.map(function (r) { return filaReceta(r, conNumero); })); }
  function carta() {
    var propias = registros.filter(function (r) { return r.tipo === 'Cóctel' && r.estado !== 'Archivada' && propio(r); }).sort(porNombre);
    var deCarta = propias.filter(numeroCarta), mias = propias.filter(function (r) { return !numeroCarta(r); }).sort(function (a, b) { return conVideo(b) - conVideo(a); });
    var zona = el('div');
    var entrada = el('input', { type: 'search', placeholder: 'Buscar en la carta…', 'aria-label': 'Buscar en la carta', value: texto, enterkeyhint: 'search' });
    var pestanas = el('div', { 'class': 'solapas', role: 'group', 'aria-label': 'Qué se ve' }, [['', 'Todas'], ['Carta', 'Carta'], ['Propias', 'Propias']].map(function (p) {
      return el('button', { type: 'button', 'data-p': p[0], texto: p[1], onclick: function () { solapa = p[0]; pintarLista(); } });
    }));
    function galeria(titulo_, lista_) {
      if (!lista_.length) return null;
      return el('section', { 'class': 'tira' }, [el('h2', { texto: titulo_ }), el('div', { 'class': 'galeria' }, lista_.map(function (r) {
        var lamina = el('span', { 'class': 'lamina' });
        pintarFoto(lamina, r);
        return el('div', { 'class': 'pieza' }, [
          el('button', { type: 'button', 'class': 'abre', onclick: function () { abrirFicha(r); } }, [lamina, el('b', { texto: r.nombre }), el('small', { texto: r.tecnica || '' })]),
          gn.botonMas(r, vista), botonServicio(r)]);
      }))]);
    }
    function pintarLista() {
      var q = normal(texto.trim());
      zona.textContent = '';
      [].forEach.call(pestanas.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === solapa)); });
      if (q) {
        var vis = hallar(propias, q);
        zona.appendChild(vis.length ? filas(vis, true) : gn.vacio('No está en la carta', 'Pruebe en Buscar: mira en todo el libro.'));
        return;
      }
      if (!propias.length) { zona.appendChild(gn.vacio('La carta está vacía', 'Añada cócteles desde Biblioteca.')); return; }
      if (solapa !== 'Carta') { var m = mosaico(propias); if (m) zona.appendChild(m); }
      var piezas = [];
      if (solapa !== 'Carta') piezas.push(galeria('Propias', mias));
      if (solapa !== 'Propias') [['Aterciopelados', 'Aterciopelados y satinados'], ['Fluidos', 'Fluidos y vibrantes'], ['Clarificados', 'Clarificados y translúcidos'], ['Otros', 'Otros']].forEach(function (f) {
        piezas.push(galeria(f[1], deCarta.filter(function (r) { return familia(r) === f[0]; })));
      });
      piezas.forEach(function (p) { if (p) zona.appendChild(p); });
    }
    entrada.addEventListener('input', function () { texto = entrada.value; pintarLista(); });
    var nFav = registros.filter(gn.favorito).length, nRec = gn.recientes().length, nTurno = gn.total();
    app.appendChild(pestanas);
    app.appendChild(el('div', { 'class': 'buscar' }, [entrada]));
    app.appendChild(el('div', { 'class': 'atajos' }, [
      el('button', { type: 'button', onclick: function () { ir({ p: 'turno', tipo: 'Cóctel' }); } }, [el('b', { texto: String(nTurno) }), el('span', { texto: 'Turno' })]),
      el('button', { type: 'button', onclick: function () { ir({ p: 'favoritos', tipo: 'Cóctel' }); } }, [el('b', { texto: String(nFav) }), el('span', { texto: 'Favoritos' })]),
      el('button', { type: 'button', onclick: function () { ir({ p: 'recientes', tipo: 'Cóctel' }); } }, [el('b', { texto: String(nRec) }), el('span', { texto: 'Recientes' })])]));
    app.appendChild(el('main', { 'class': 'servicio-lista carta' }, [zona]));
    pintarLista();
  }
  var solapa = '';
  // El modo servicio a un toque desde la carta y las listas, sin pasar por la ficha.
  function botonServicio(r) {
    return el('button', { type: 'button', 'class': 'rapido', 'aria-label': 'Modo servicio de ' + r.nombre, onclick: function () { apuntar('ficha', r.nombre); gn.visto(r); tal.servicio(r); } }, [el('i', { 'class': 'ico', 'aria-hidden': 'true' })]);
  }
  /** Portada: el cóctel que tiene vídeo, en grande, y cuatro fotos al lado. */
  function mosaico(lista_) {
    var estrella = lista_.filter(conVideo)[0];
    if (!estrella) return null;
    var otras = lista_.filter(function (r) { return r !== estrella && r.foto; });
    var salto = Math.max(1, Math.floor(otras.length / 4)), cuatro = [0, 1, 2, 3].map(function (i) { return otras[i * salto]; }).filter(Boolean);
    return el('div', { 'class': 'mosaico' }, [estrella].concat(cuatro).map(function (r) {
      var lamina = el('span', { 'class': 'lamina' });
      pintarFoto(lamina, r);
      if (r === estrella) pintarVideo(lamina, r);
      return el('button', { type: 'button', 'aria-label': 'Abrir ' + r.nombre, onclick: function () { abrirFicha(r); } }, [lamina]);
    }));
  }
  // Vídeos: van cifrados como las fotos, con la misma clave de la ficha. Con «reducir movimiento» queda la foto.
  function conVideo(r) { var m = /^cifrada:([0-9a-f]{32}):/.exec(r.foto || ''); return !!m && ['3f3efd56e1abb8db85a04b02160ce6b2'].indexOf(m[1]) >= 0; }
  var videos = {};
  function pintarVideo(nodo, r) {
    if (!conVideo(r) || window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    if (!videos[r.foto]) videos[r.foto] = llamar('video', r.id);
    videos[r.foto].then(function (url) {
      var v = el('video', { src: url, muted: '', loop: '', playsinline: '', autoplay: '', 'aria-hidden': 'true' });
      v.muted = true;
      nodo.insertBefore(v, nodo.firstChild);
      nodo.classList.add('con-video');
      var p = v.play(); if (p) p.catch(function () { /* ahorro de batería: queda el primer fotograma */ });
    }, function () { delete videos[r.foto]; });
  }
  function pantallaBuscar() {
    var zona = el('div');
    var entrada = el('input', { type: 'search', placeholder: 'Cóctel, producción, botella, técnica…', 'aria-label': 'Buscar en todo el libro', value: texto, enterkeyhint: 'search', autocomplete: 'off' });
    function pintarRes() {
      var q = normal(texto.trim());
      zona.textContent = '';
      if (!q) {
        var rec = gn.recientes();
        zona.appendChild(rec.length ? el('div', {}, [el('h2', { 'class': 'grupo', texto: 'Abiertas hace poco' }), filas(rec, false)]) : gn.vacio('Busque en todo el libro', 'Por nombre, ingrediente, botella, técnica o garnish.'));
        return;
      }
      var pesos = hallar(registros, q);
      if (!pesos.length) { zona.appendChild(gn.vacio('No lo encuentro', 'Pruebe con una botella o una técnica.')); return; }
      SECCIONES.forEach(function (s) {
        var de = pesos.filter(function (x) { return x.tipo === s[0]; });
        if (de.length) zona.appendChild(el('div', {}, [el('h2', { 'class': 'grupo', texto: s[1] + ' · ' + de.length }), filas(de, false)]));
      });
    }
    entrada.addEventListener('input', function () { texto = entrada.value; pintarRes(); });
    app.appendChild(el('section', { 'class': 'titular' }, [el('h1', { texto: 'Buscar' })]));
    app.appendChild(el('div', { 'class': 'buscar' }, [entrada]));
    app.appendChild(el('main', { 'class': 'servicio-lista' }, [zona]));
    pintarRes();
    setTimeout(function () { entrada.focus(); }, 60);
  }
  function volverACarta() { return el('button', { 'class': 'enlace atras', type: 'button', texto: '‹ Carta', onclick: function () { ir({ p: 'carta', tipo: 'Cóctel' }); } }); }
  function favoritos() {
    var visibles = registros.filter(gn.favorito).sort(porNombre);
    app.appendChild(el('section', { 'class': 'titular' }, [volverACarta(), el('h1', { texto: 'Favoritos' })]));
    app.appendChild(el('main', { 'class': 'servicio-lista' }, [visibles.length ? filas(visibles, true) : gn.vacio('Aún sin favoritos', 'Toque el corazón en una ficha.')]));
  }
  function recientes() {
    var visibles = gn.recientes();
    app.appendChild(el('section', { 'class': 'titular' }, [volverACarta(), el('h1', { texto: 'Recientes' })]));
    app.appendChild(el('main', { 'class': 'servicio-lista' }, [visibles.length ? filas(visibles, true) : gn.vacio('Nada todavía', 'Aquí salen las últimas fichas que abra.')]));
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
      var t = el('button', { 'class': 'tarjeta', type: 'button', onclick: function () { abrirFicha(r); } }, [lamina, el('span', { 'class': 'rotulo' }, [medir(el('span', { 'class': 'nombre', texto: r.nombre }), r.nombre),
        el('span', { 'class': 'pie', texto: r.tecnica || r.resumen || '' })])]);
      return el('div', { 'class': 'car' }, [t,
        numero ? el('span', { 'class': 'num serie', texto: 'Nº ' + ('00' + numero).slice(-3) }) : null,
        etiqueta ? el('span', { 'class': 'chip' + (numero ? ' bajo' : ''), texto: etiqueta }) : null,
        gn.coctel(r) ? gn.botonMas(r, vista) : null]);
    }));
  }

  // Sin personaje: la portada de acceso va sin imagen.
  function titulo() {
    return el('div', { 'class': 'logo-titulo' });
  }

  function normal(t) { return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  // ---------- Buscador: palabras en cualquier orden, número de carta y pequeñas erratas ----------
  /** Distancia de edición (con letras cambiadas de sitio), cortando en cuanto pasa del tope. */
  function errata(a, b, tope) {
    if (Math.abs(a.length - b.length) > tope) return tope + 1;
    var antes2 = [], antes = [], i, j;
    for (j = 0; j <= b.length; j++) antes[j] = j;
    for (i = 1; i <= a.length; i++) {
      var fila = [i], minimo = i;
      for (j = 1; j <= b.length; j++) {
        var v = Math.min(antes[j] + 1, fila[j - 1] + 1, antes[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, antes2[j - 2] + 1);
        fila[j] = v; if (v < minimo) minimo = v;
      }
      if (minimo > tope) return tope + 1;
      antes2 = antes; antes = fila;
    }
    return antes[b.length];
  }
  function palabras(t) { return t.split(/[^a-z0-9]+/).filter(Boolean); }
  /** 0 si no casa; cuanto más alto, mejor. Las erratas solo cuentan si la palabra tal cual no está. */
  function puntua(r, q) {
    q = q.trim().replace(/\s+/g, ' ');
    if (!q) return 1;
    var nombre = normal(r.nombre || ''), num = numeroCarta(r);
    if (/^\d{1,3}$/.test(q) && num && Number(num) === Number(q) && propio(r)) return 10;
    if (nombre === q) return 9;
    if (nombre.indexOf(q) === 0) return 8;
    if (nombre.indexOf(q) >= 0) return 7;
    var todo = normal(CAMPOS_BUSQUEDA.concat(['vaso']).map(function (c) { return r[c] || ''; }).join(' '));
    if (todo.indexOf(q) >= 0) return 5;
    var ps = palabras(q);
    if (!ps.length) return 0;
    if (ps.every(function (p) { return nombre.indexOf(p) >= 0; })) return 6;
    if (ps.every(function (p) { return todo.indexOf(p) >= 0; })) return 4;
    function parecida(p, lista) {
      if (p.length < 4 || /\d/.test(p)) return false;
      var tope = p.length < 8 ? 1 : 2;
      return lista.some(function (w) { return w.length > 3 && (errata(p, w, tope) <= tope || (w.length > p.length && errata(p, w.slice(0, p.length), 1) <= 1)); });
    }
    var enNombre = palabras(nombre), enTodo = null;
    if (ps.every(function (p) { return nombre.indexOf(p) >= 0 || parecida(p, enNombre); })) return 3;
    if (ps.every(function (p) { if (todo.indexOf(p) >= 0) return true; enTodo = enTodo || palabras(todo); return parecida(p, enTodo); })) return 2;
    return 0;
  }
  /** Las que casan, de mejor a peor. Si alguna casa tal cual, las que solo se parecen no salen. */
  function hallar(lista_, q) {
    var x = lista_.map(function (r) { return { r: r, w: puntua(r, q) }; }).filter(function (y) { return y.w > 0; });
    if (x.some(function (y) { return y.w >= 4; })) x = x.filter(function (y) { return y.w >= 4; });
    return x.sort(function (a, b) { return (a.r.estado === 'Archivada') - (b.r.estado === 'Archivada') || b.w - a.w || porNombre(a.r, b.r); }).map(function (y) { return y.r; });
  }

  // La carta abre con lo propio (y lo que aún no tiene colección); el resto, cada uno en su botón.
  function propio(r) { return !r.coleccion || r.coleccion === 'Propias'; }
  function importada(r) { return /^(Instagram|Ideas profesionales)/i.test(r.coleccion || ''); }
  function familia(r) {
    var m = /^(Aterciopelados|Fluidos|Clarificados)/.exec(r.resumen || '');
    return m ? m[1] : 'Otros';
  }
  function esPrebatch(r) { return /^(prebatch|premix|base )|prebatch/i.test(r.nombre) || /· prebatch/i.test(r.resumen || ''); }
  function numeroCarta(r) { return (/Número en carta: *(\d+)/.exec(r.datos || '') || [])[1]; }

  function contenido(zona, seccion) {
    zona.textContent = '';
    var q = normal(texto.trim());
    var base = q ? hallar(registros, q) : registros.filter(function (r) { return r.tipo === seccion[0]; });
    var vivas = base.filter(function (r) { return q || r.estado !== 'Archivada'; });
    var porFamilia = !q && seccion[0] === 'Cóctel' && vivas.some(propio);
    var ideas = !q && seccion[0] === 'Propuesta' && vivas.some(importada) && vivas.some(function (r) { return !importada(r); });
    var opciones = [['', porFamilia ? 'Todos' : ideas ? 'Propias' : 'Todas']];
    if (!q && seccion[0] === 'Producción' && vivas.some(esPrebatch)) opciones.push(['p:', 'Prebatch']);
    if (porFamilia) {
      ['Aterciopelados', 'Fluidos', 'Clarificados', 'Otros'].forEach(function (f) {
        if (vivas.some(function (r) { return propio(r) && familia(r) === f; })) opciones.push(['f:' + f, f]);
      });
    }
    vivas.forEach(function (r) {
      if (porFamilia && propio(r)) return;
      if (ideas && !importada(r)) return;
      if (r.coleccion && !opciones.some(function (o) { return o[0] === 'c:' + r.coleccion; })) opciones.push(['c:' + r.coleccion, r.coleccion]);
    });
    var varias = opciones.length > (porFamilia || ideas ? 1 : 2);
    if (!varias) opciones = [];
    if (!opciones.some(function (o) { return o[0] === filtro; })) filtro = '';

    var visibles = vivas.filter(function (r) {
      if (filtro === 'p:') return esPrebatch(r);
      if (filtro.slice(0, 2) === 'c:') return r.coleccion === filtro.slice(2);
      if (porFamilia) return propio(r) && (!filtro || familia(r) === filtro.slice(2));
      if (ideas) return !importada(r);
      return true;
    });
    if (!q) visibles.sort(porNombre);

    if (q) zona.appendChild(el('p', { 'class': 'sub', texto: visibles.length + ' en todo el libro' }));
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
        el('p', { 'class': 'ayuda' + (String(p.alergenos || '').trim() ? '' : ' alerta'), texto: 'Alérgenos: ' + (String(p.alergenos || '').trim() || 'sin verificar') }),
        p.notas ? el('p', { 'class': 'ayuda', texto: p.notas }) : null,
        el('button', { 'class': 'btn borde mini', type: 'button', texto: 'Abrir su ficha', onclick: function () {
          gn.visto(p);
          ir({ p: 'ficha', tipo: p.tipo, id: p.id, vuelta: vista });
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
    if (!vista.vuelta) gn.visto(r);
    var archivo = el('input', { type: 'file', accept: 'image/*', hidden: '' });
    archivo.addEventListener('change', function () { if (archivo.files[0]) enviarFoto(r, archivo.files[0]); });
    var botones = [
      el('button', { 'class': 'btn claro mini', texto: 'Modo servicio', onclick: function () { tal.servicio(r); } }),
      soyDueno() ? el('button', { 'class': 'btn borde mini', texto: 'PDF', onclick: function () { comp.pdf(r, ajustes.email); } }) : null,
      el('button', { 'class': 'btn borde mini', texto: 'Editar', onclick: function () { ir({ p: 'editar', tipo: r.tipo, id: r.id, vuelta: vista.vuelta }); } }),
      el('button', { 'class': 'btn borde mini', texto: r.foto ? 'Cambiar foto' : 'Añadir foto', onclick: function () { archivo.click(); } }),
      el('button', { 'class': 'btn borde mini', texto: 'Duplicar', onclick: function () { ir({ p: 'editar', tipo: r.tipo, copiaDe: r.id }); } })
    ];
    var volver = el('button', { 'class': 'redondo volver', type: 'button', texto: '←', 'aria-label': 'Volver', onclick: function () {
      var y = volverY;
      ir(vista.vuelta || { p: 'carta', tipo: 'Cóctel' });
      window.scrollTo(0, y);
    } });
    var cab = el('section', { 'class': 'cabecera' }, [volver, gn.corazon(r)]);
    pintarFoto(cab, r); pintarVideo(cab, r);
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
    // Los alérgenos no desaparecen nunca: si falta el dato, se dice.
    var conAlergenos = r.tipo !== 'Método', sinDato = conAlergenos && !String(r.alergenos || '').trim();
    var servicio = [['Vaso', r.vaso], ['Hielo', r.hielo], ['Garnish', r.garnish], ['Alérgenos', conAlergenos ? (sinDato ? 'Sin verificar' : r.alergenos) : '']].filter(function (p) { return p[1]; });
    if (servicio.length) izq.appendChild(bloque('Servicio', el('div', { 'class': 'chapas' }, servicio.map(function (p) {
      return el('div', { 'class': p[0] === 'Alérgenos' ? 'chapa alergia' + (sinDato ? ' sin-dato' : '') : 'chapa' }, [el('small', { 'class': 'serie', texto: p[0] }), el('span', { texto: p[1] })]);
    }))));
    if (montar) izq.appendChild(montar);
    var esCoctel = r.tipo === 'Cóctel' || r.tipo === 'Propuesta';
    var previo = window.detalle.antes(r, esCoctel ? produccionesDe(r).map(function (p) { return p.nombre; }) : []);
    if (previo.length && r.pasos) izq.appendChild(bloque('Antes de empezar', pares(previo)));
    if (r.pasos) izq.appendChild(bloque(esCoctel ? 'Montaje paso a paso' : 'Elaboración paso a paso', pasos(r.pasos, r)));
    var presentacion = bloquePresentacion(r);
    if (presentacion) izq.appendChild(presentacion);
    var producir = esCoctel ? bloqueProducciones(r) : null;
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
    if (soyDueno()) der.appendChild(bloqueVersiones(r));
    if (!soyDueno()) acciones.querySelectorAll('button').forEach(function (b) { if (b.textContent !== 'Modo servicio') b.remove(); });
    app.appendChild(el('div', { 'class': 'ficha' }, [izq, der]));
    app.appendChild(el('div', { 'class': 'acciones-ficha' }, [acciones, archivo]));
  }

  var CAMPOS_VERSION = [['nombre', 'Nombre'], ['ingredientes', 'Receta'], ['pasos', 'Elaboración'], ['vaso', 'Vaso'], ['hielo', 'Hielo'], ['garnish', 'Garnish'],
    ['alergenos', 'Alérgenos'], ['botella', 'Prebatch'], ['pasos_botella', 'Montaje con prebatch'], ['notas', 'Notas'], ['estado', 'Estado'],
    ['tipo', 'Sección'], ['coleccion', 'Colección'], ['resumen', 'Descripción'], ['tecnica', 'Técnica'], ['datos', 'Datos'], ['rinde', 'Rinde'], ['rinde_unidad', 'Unidad del rinde'], ['secreta', 'Secreta'],
    ['origen', 'Origen'], ['autor', 'Autor'], ['enlace', 'Enlace'], ['equipo', 'Equipo'], ['trabajo_min', 'Trabajo'], ['espera_min', 'Espera']];
  function valorVersion(v) { return v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); }
  function bloqueVersiones(r) {
    var zona = el('div');
    var abrir = el('button', { 'class': 'btn borde mini', type: 'button', texto: 'Ver versiones anteriores', onclick: function () {
      abrir.remove();
      zona.appendChild(el('p', { 'class': 'ayuda', texto: 'Cargando…' }));
      llamar('historial', r.id).then(function (filas) {
        zona.textContent = '';
        var previa = r;
        var utiles = filas.map(function (v) {
          var cambia = CAMPOS_VERSION.filter(function (c) { return valorVersion(v.ficha[c[0]]) !== valorVersion(previa[c[0]]); }).map(function (c) { return c[1]; });
          previa = v.ficha;
          return { v: v, cambia: cambia };
        }).filter(function (x) { return x.cambia.length; });
        if (!utiles.length) { zona.appendChild(el('p', { 'class': 'ayuda', texto: 'No hay versiones anteriores con cambios.' })); return; }
        utiles.forEach(function (x) {
          var cuando = new Date(x.v.momento).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
          zona.appendChild(el('div', { 'class': 'version' }, [
            el('div', {}, [el('b', { texto: cuando }), el('small', { texto: 'Luego cambió: ' + x.cambia.join(', ').toLowerCase() })]),
            el('button', { 'class': 'btn borde mini', type: 'button', texto: 'Recuperar', onclick: function (ev) {
              if (!window.confirm('¿Volver a la versión del ' + cuando + '? La actual queda guardada en esta misma lista.')) return;
              ev.target.disabled = true;
              llamar('recuperar', r.id, x.v, r.actualizado, r.secreta === true).then(function (res) { sustituir(res.registro); avisar('Versión recuperada.'); pintar(); }, function (e) {
                ev.target.disabled = false;
                if (e && e.codigo === 'conflicto') avisar('La ficha acaba de cambiar en otro aparato: vuelva a abrirla y repita.', true); else fallo(e);
              });
            } })]));
        });
      }, function (e) { zona.textContent = ''; zona.appendChild(el('p', { 'class': 'ayuda', texto: e.message })); });
    } });
    return bloque('Versiones anteriores', el('div', {}, [abrir, zona]));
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
          ir(r ? { p: 'ficha', tipo: r.tipo, id: r.id, vuelta: vista.vuelta } : { p: 'lista', tipo: inicial.tipo });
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
        ir({ p: 'ficha', tipo: res.registro.tipo, id: res.registro.id, vuelta: vista.vuelta });
        if (res.aviso) avisar(res.aviso, true);
        else avisar('Guardado.');
      }, function (e) {
        guardarBtn.disabled = false; guardarBtn.textContent = 'Guardar';
        if (e && e.codigo === 'conflicto') {
          if (window.confirm('Esta ficha se cambió en otro aparato mientras la editaba.\n\n¿Guardar la suya encima? La otra versión queda en «Versiones anteriores».')) { base = ''; form.requestSubmit(); }
          else avisar('No se ha guardado. Copie sus cambios, salga y vuelva a abrir la ficha.', true);
          return;
        }
        fallo(e);
      });
    });
    app.appendChild(form);
  }

  // ---------- Ajustes ----------
  function claveUltima() { return 'recetario.ultimaCopia.' + String(ajustes.email || '').toLowerCase(); }
  function ultimaCopia() { try { return window.localStorage.getItem(claveUltima()) || ''; } catch (e) { return ''; } }
  function fechaCorta(iso) { return new Date(iso).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  function copiaCompleta(boton, estado) {
    boton.disabled = true;
    var clave = claveUltima();
    llamar('exportarCompleto', function (t) { estado.textContent = t; }).then(function (c) {
      var nombre = 'recetario-copia-' + c.fecha.slice(0, 10) + '.zip';
      var archivo = new File([c.zip], nombre, { type: 'application/zip' });
      function apuntarCopia() { if (!c.faltan.length) { try { window.localStorage.setItem(clave, c.fecha); } catch (e) { /* sin almacén */ } } }
      estado.textContent = 'Copia lista: ' + c.fichas + ' fichas y ' + c.fotos + (c.fotos === 1 ? ' foto' : ' fotos') + (c.faltan.length ? '. INCOMPLETA, no se pudo incluir: ' + c.faltan.join(', ') + '. Repita con buena conexión' : '. Ahora pulse «Guardar en Drive»') + '.';
      boton.disabled = false;
      // En el móvil se abre el menú de compartir (elija «Drive» o «Guardar en Archivos»); en el PC se descarga.
      var guardar = el('button', { 'class': 'btn claro mini', type: 'button', texto: 'Guardar en Drive', onclick: function () {
        if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
          navigator.share({ files: [archivo], title: nombre }).then(apuntarCopia, function (e) { if (e.name !== 'AbortError') bajar(); });
        } else bajar();
      } });
      function bajar() {
        var url = URL.createObjectURL(c.zip), a = el('a', { href: url, download: nombre });
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
        apuntarCopia();
      }
      var viejo = estado.parentNode.querySelector('.guardar-copia');
      if (viejo) viejo.remove();
      guardar.classList.add('guardar-copia');
      estado.parentNode.insertBefore(guardar, estado.nextSibling);
    }, function (e) { boton.disabled = false; estado.textContent = ''; fallo(e); });
  }
  // Abre una copia guardada, comprueba que no está dañada y la compara con lo que hay ahora en la base.
  function comprobarCopia(archivo, estado) {
    estado.textContent = 'Comprobando…';
    archivo.arrayBuffer().then(function (buf) {
      var partes = window.copiaCompleta.leerZip(buf);
      if (!partes['copia.json']) throw new Error('A esa copia le falta copia.json.');
      var c = JSON.parse(new TextDecoder().decode(partes['copia.json']));
      var fotos = Object.keys(partes).filter(function (n) { return /^fotos\//.test(n); }).length;
      var ids = {}; c.recetas.forEach(function (r) { ids[r.id] = r; });
      var nuevas = registros.filter(function (r) { return !ids[r.id]; }).length;
      var cambiadas = registros.filter(function (r) { return ids[r.id] && ids[r.id].actualizado !== r.actualizado; }).length;
      var ahora = {}; registros.forEach(function (r) { ahora[r.id] = true; });
      var bajas = c.recetas.filter(function (r) { return !ahora[r.id]; }).length;
      var vacias = c.recetas.filter(function (r) { return !r.nombre; }).length;
      var resumen = partes['resumen.json'] ? JSON.parse(new TextDecoder().decode(partes['resumen.json'])) : null;
      // Cada archivo que la copia debería llevar, por su nombre.
      var esperados = [];
      c.recetas.forEach(function (r) {
        if (r.foto) esperados.push(['fotos/' + r.id + '.jpg', 'la foto de «' + r.nombre + '»']);
        if (/^Presentación: *cifrada:/m.test(r.datos || '')) esperados.push(['presentaciones/' + r.id + '.pdf', 'el PDF de «' + r.nombre + '»']);
      });
      (c.ofertas || []).forEach(function (o) { if (o.archivo) esperados.push(['documentos/' + o.archivo, 'el documento «' + (o.nombre_archivo || o.archivo) + '»']); });
      var ausentes = esperados.filter(function (x) { return !partes[x[0]]; }).map(function (x) { return x[1]; });
      estado.textContent = (ausentes.length || !resumen ? 'Copia INCOMPLETA del ' : 'Copia sin daños del ') + fechaCorta(c.fecha) + ': ' + c.recetas.length + ' fichas, ' + (c.historial || []).length + ' versiones anteriores, ' + fotos + (fotos === 1 ? ' foto. ' : ' fotos. ') +
        (ausentes.length ? 'Le falta ' + ausentes.join(', ') + '. ' : 'Están todos sus archivos (' + esperados.length + '). ') +
        (!resumen ? 'Le falta resumen.json. ' : resumen.faltan && resumen.faltan.length ? 'Al hacerla no se pudo incluir: ' + resumen.faltan.join(', ') + '. ' : '') +
        (nuevas || cambiadas || bajas ? 'Desde entonces hay ' + nuevas + ' fichas nuevas, ' + cambiadas + ' cambiadas y ' + bajas + ' que ya no están: haga una copia nueva.' : 'Las fichas coinciden con las de ahora.') +
        (vacias ? ' Atención: ' + vacias + ' fichas sin nombre.' : '');
    }).catch(function (e) { estado.textContent = 'Esa copia no vale: ' + e.message; });
  }
  function panelCopia() {
    var estado = el('p', { 'class': 'ayuda', role: 'status' });
    var hacer = el('button', { 'class': 'btn mini', type: 'button', texto: 'Hacer copia completa', onclick: function () { copiaCompleta(hacer, estado); } });
    var elegir = el('input', { type: 'file', accept: '.zip,application/zip', hidden: '' });
    elegir.addEventListener('change', function () { if (elegir.files[0]) comprobarCopia(elegir.files[0], estado); elegir.value = ''; });
    var ultima = ultimaCopia();
    return el('div', { 'class': 'panel' }, [
      el('h3', { texto: 'Copia de seguridad' }),
      el('p', { texto: 'Un solo archivo con todas las fichas, su historial, insumos, guía, higiene, fotos y documentos. Guárdelo en su Drive una vez por semana.' }),
      el('p', { 'class': 'ayuda', texto: ultima ? 'Última copia desde este aparato: ' + fechaCorta(ultima) + '.' : 'Todavía no ha hecho ninguna copia desde este aparato.' }),
      el('div', { 'class': 'botones' }, [hacer, el('button', { 'class': 'btn borde mini', type: 'button', texto: 'Comprobar una copia', onclick: function () { elegir.click(); } })]),
      estado, elegir]);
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

  // Versión instalada y botón para traer la última sin esperar.
  function panelVersion() {
    var s = document.querySelector('script[src*="app.js"]'), v = s ? (s.src.split('v=')[1] || '') : '';
    return el('div', { 'class': 'panel' }, [
      el('h3', { texto: 'Versión' }),
      el('p', { texto: 'Tiene la versión ' + v + '.' }),
      el('button', { 'class': 'btn mini', type: 'button', texto: 'Actualizar ahora', onclick: function (ev) {
        ev.target.disabled = true; ev.target.textContent = 'Actualizando…';
        var listo = function () { location.replace(location.pathname + '?v=' + Date.now()); };
        var pasos = [];
        if (window.caches) pasos.push(caches.delete('recetario-app'));
        if (navigator.serviceWorker) pasos.push(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }));
        Promise.all(pasos).then(listo, listo);
      } })
    ]);
  }

  function pantallaAjustes() {
    var zona = el('div', { 'class': 'formulario' }, [
      el('h2', { texto: 'Ajustes' }),
      el('div', { 'class': 'panel' }, [
        el('h3', { texto: 'Su cuenta' }),
        el('p', { texto: ajustes.email || '' }),
        el('button', { 'class': 'btn mini', texto: 'Cerrar sesión', onclick: function () {
          servidor.salir().then(function () { registros = []; fotos = {}; pidiendo = {}; acceso(); });
        } })
      ]),
      panelVersion(),
      soyDueno() ? panelCopia() : null,
      soyDueno() ? gn.panelFotos(subirDeBloque) : null,
      soyDueno() ? comp.equipo() : null,
      soyDueno() ? panelAccesos() : null,
      soyDueno() ? comp.notion() : null
    ]);
    app.appendChild(zona);
  }

  // ---------- Arranque ----------
  var sinConexion = false, fechaDatos = '';
  function franja() {
    var f = document.getElementById('sinred');
    f.hidden = !sinConexion;
    f.textContent = sinConexion ? 'Sin conexión · fichas guardadas el ' + fechaCorta(fechaDatos) + ' · no se puede editar' : '';
    document.body.classList.toggle('sin-red', sinConexion);
  }
  function aplicar(res) {
    registros = res.registros; ajustes = res.ajustes;
    sinConexion = !!res.sinConexion; fechaDatos = res.fechaDatos || '';
    gn.cuenta(ajustes.email);
    franja();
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
  herramientas.alergenos = function (r) { return lab.textoAlergenos(r); };
  herramientas.dueno = soyDueno;
  herramientas.seccion = function () { return ultimaSeccion; };
  lab = window.laboratorio(herramientas);
  tal = window.taller(herramientas);
  comp = window.compartir(herramientas);
  gn = window.gnomo(herramientas);

  function sincronizar(aMano) {
    return llamar('sincronizar').then(function (res) {
      var antes = sinConexion;
      aplicar(res);
      if (antes && !sinConexion) res.cambios = 1;
      if (['lista', 'ficha', 'carta', 'favoritos', 'recientes', 'buscar'].indexOf(vista.p) >= 0 && !document.querySelector('.servicio, .cocina') && (aMano || res.cambios)) pintar();
      if (res.aviso) avisar(res.aviso, true);
      else if (res.sinConexion) { if (aMano) avisar('Sigue sin conexión: se ven las fichas guardadas.', true); }
      else if (res.pendientes) avisar('Quedan ' + res.pendientes + ' por sincronizar.', true);
      else if (aMano) avisar('Todo al día.');
    }, function (e) { if (aMano) pintar(); fallo(e); });
  }

  document.getElementById('marca').addEventListener('click', function () { texto = ''; filtro = ''; ir({ p: 'carta', tipo: 'Cóctel' }); });
  document.getElementById('nueva').addEventListener('click', function () {
    var tipo = SECCIONES.some(function (s) { return s[0] === vista.tipo; }) ? vista.tipo : 'Propuesta';
    ir({ p: 'editar', tipo: tipo });
  });
  document.getElementById('irAjustes').addEventListener('click', function () { ir({ p: 'ajustes', tipo: vista.tipo }); });
  window.addEventListener('beforeunload', function (e) { if (sucio) { e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('popstate', function (e) {
    if (servidor.haySesion()) ir(e.state && e.state.p ? e.state : { p: 'carta', tipo: 'Cóctel' }, true);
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
    // Pegar aquí el enlace personal del dueño también vale (útil en la app ya instalada en el iPhone).
    correo.addEventListener('input', function () {
      var m = /#dueno=([0-9a-f]{64})/.exec(correo.value);
      if (!m) return;
      correo.value = ''; listo(false); decir('Entrando…');
      servidor.entrarComoDueno(m[1]).then(arrancar, mal);
    });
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
      vista = { p: 'carta', tipo: 'Cóctel', id: '' };
      pintar();
      if (!registros.length) avisar('No hay fichas visibles para esta cuenta.', true);
      else if (res.aviso) avisar(res.aviso, true);
      else if (soyDueno() && !sinConexion && (!ultimaCopia() || Date.now() - new Date(ultimaCopia()) > 7 * 864e5)) avisar('Hace más de una semana sin copia de seguridad: Ajustes → Hacer copia completa.', true);
    }, function (e) {
      if (e.codigo === 'sesion') return acceso(false, e.message);
      app.textContent = '';
      app.appendChild(el('div', { 'class': 'vacio' }, [el('p', { texto: 'No se ha podido abrir: ' + e.message }),
        el('button', { 'class': 'btn', texto: 'Reintentar', onclick: arrancar })]));
    });
  }

  window.addEventListener('online', function () { if (sinConexion && servidor.haySesion()) sincronizar(false); });
  // Al volver a la app se traen los cambios hechos en otro dispositivo.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && servidor.haySesion() && ['lista', 'ficha', 'carta', 'favoritos', 'recientes', 'buscar'].indexOf(vista.p) >= 0 && !document.querySelector('.servicio, .cocina')) sincronizar(false);
  });

  // Vuelta desde el enlace del correo: la sesión viene en la dirección, que se borra al momento.
  var vuelta = /^#(access_token|error)=/.test(window.location.hash) ? window.location.hash : '';
  var dueno = DUENO.exec(window.location.hash);
  if (vuelta || dueno) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  if (dueno) servidor.entrarComoDueno(dueno[1]).then(arrancar, function (e) { acceso(false, e.message); });
  else if (vuelta) servidor.entrarConFragmento(vuelta).then(arrancar, function (e) { acceso(false, e.message); });
  else if (servidor.haySesion()) arrancar();
  else acceso();
})();
