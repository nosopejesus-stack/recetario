/* Acceso a la base privada (Supabase). Sin librerías externas.
   La clave publicable puede ir en el código: sin una sesión autorizada, la base no devuelve nada. */
(function (global) {
  'use strict';
  var URL_BASE = 'https://dlpiklzfmjrhnwcrcgho.supabase.co';
  // Versión publicada (la de index.html): se añade a imágenes y fotos para que ningún aparato se quede con las viejas.
  var actual = (global.document.currentScript && global.document.currentScript.src.split('?v=')[1]) || '';
  global.VERSION_ARCHIVOS = actual ? '?v=' + actual : '';
  var CLAVE = 'sb_publishable_y4i0vMzlxlSkXG1wF2fzVg_6jYCR3fB';
  var LLAVE = 'summum.sesion';
  var CAMPOS = ['nombre', 'tipo', 'estado', 'coleccion', 'resumen', 'tecnica', 'ingredientes', 'pasos', 'vaso', 'hielo',
    'garnish', 'alergenos', 'botella', 'pasos_botella', 'datos', 'notas'];
  var rutas = {}, ultimaHuella = '', renovando = null;

  function sesion() {
    try { return JSON.parse(global.localStorage.getItem(LLAVE)); } catch (e) { return null; }
  }
  function guardarSesion(s) {
    if (!s) { global.localStorage.removeItem(LLAVE); return; }
    global.localStorage.setItem(LLAVE, JSON.stringify({
      access_token: s.access_token, refresh_token: s.refresh_token,
      caduca: Date.now() + (s.expires_in || 3600) * 1000, email: (s.user && s.user.email) || ''
    }));
  }

  function error(mensaje, codigo) {
    var e = new Error(mensaje);
    e.codigo = codigo;
    return e;
  }

  function traducir(m) {
    if (/Invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
    if (/Email not confirmed/i.test(m)) return 'Falta confirmar el correo: pulse el enlace que le ha llegado.';
    if (/already registered/i.test(m)) return 'Ese acceso ya existe: pulse Entrar.';
    if (/rate limit|too many|security purposes/i.test(m)) return 'Demasiados intentos. Espere unos minutos.';
    if (/signups not allowed|user not found/i.test(m)) return 'Ese correo no tiene acceso todavía.';
    if (/invalid or has expired|otp_expired|token has expired/i.test(m)) return 'El enlace ya se usó o ha caducado: pida otro.';
    if (/not authorized|error sending/i.test(m)) return 'No se ha podido enviar el correo a esa dirección.';
    if (/Password should/i.test(m)) return 'La contraseña es demasiado débil.';
    return m;
  }

  async function pedir(ruta, opciones) {
    var r;
    try { r = await global.fetch(URL_BASE + ruta, opciones); } catch (e) { throw error('Sin conexión a internet.', 'red'); }
    var texto = await r.text();
    var datos = null;
    try { datos = texto ? JSON.parse(texto) : null; } catch (e) { datos = null; }
    if (!r.ok) {
      var m = (datos && (datos.msg || datos.error_description || datos.message || datos.error)) || ('Error ' + r.status);
      throw error(traducir(String(m)), r.status);
    }
    return datos;
  }

  function autenticar(ruta, cuerpo, token) {
    var cabeceras = { apikey: CLAVE, 'Content-Type': 'application/json' };
    if (token) cabeceras.Authorization = 'Bearer ' + token;
    return pedir('/auth/v1' + ruta, { method: 'POST', headers: cabeceras, body: JSON.stringify(cuerpo || {}) });
  }

  // ---------- Entrada por enlace al correo (sin contraseña) ----------
  // Solo vale el enlace del correo que se pidió en este aparato: así nadie puede meterle en otra cuenta con un enlace preparado.
  var PEDIDO = 'recetario.pedido';
  function pedido(correo) { global.localStorage.setItem(PEDIDO, String(correo).trim().toLowerCase()); }
  function admitir(s) {
    var correo = String((s && s.user && s.user.email) || '').toLowerCase();
    if (!correo || correo !== global.localStorage.getItem(PEDIDO)) throw error('Pida el enlace desde este aparato.');
    guardarSesion(s);
    global.localStorage.removeItem(PEDIDO);
  }

  // Guarda la sesión que viene en la dirección al volver del enlace, tras comprobarla con el servidor.
  async function sesionDeFragmento(fragmento) {
    var p = new global.URLSearchParams(String(fragmento).replace(/^#/, ''));
    if (p.get('error') || p.get('error_code')) throw error(traducir(p.get('error_description') || p.get('error_code') || 'Enlace no válido.'));
    var acceso = p.get('access_token'), refresco = p.get('refresh_token');
    if (!acceso || !refresco) throw error('Ese enlace no sirve para entrar.');
    var usuario = await pedir('/auth/v1/user', { headers: { apikey: CLAVE, Authorization: 'Bearer ' + acceso } });
    admitir({ access_token: acceso, refresh_token: refresco, expires_in: Number(p.get('expires_in')) || 3600, user: usuario });
  }

  // Enlace copiado del correo y pegado en la app (en el iPhone el correo abre otro navegador).
  async function sesionDePegado(texto) {
    var u;
    try { u = new global.URL(String(texto).trim()); } catch (e) { throw error('Pegue el enlace entero del correo.'); }
    if (u.origin !== URL_BASE || u.pathname !== '/auth/v1/verify' || !u.searchParams.get('token')) {
      throw error('Ese no es el enlace de acceso: cópielo del correo sin abrirlo.');
    }
    var tipo = u.searchParams.get('type') === 'signup' ? 'signup' : 'magiclink';
    admitir(await autenticar('/verify', { type: tipo, token_hash: u.searchParams.get('token') }));
  }

  // Enlace personal del dueño: entra sin correo. El servidor comprueba la clave y devuelve la sesión.
  async function sesionDeDueno(clave) {
    var s = await pedir('/functions/v1/entrar-dueno', { method: 'POST', headers: { apikey: CLAVE, 'Content-Type': 'application/json' }, body: JSON.stringify({ clave: clave }) });
    if (!s || !s.access_token || !s.refresh_token) throw error('Ese enlace no sirve para entrar.');
    guardarSesion(s);
  }

  function vigente(s) { return s && s.caduca - Date.now() > 60000; }
  // La sesión solo se borra si el servidor la rechaza de verdad: un fallo pasajero o la renovación hecha por otra pestaña no echan a nadie.
  async function renovar() {
    var s = sesion();
    if (!s) throw error('Entre de nuevo.', 'sesion');
    if (vigente(s)) return s.access_token;
    try {
      var n = await autenticar('/token?grant_type=refresh_token', { refresh_token: s.refresh_token });
      guardarSesion(n);
      return n.access_token;
    } catch (e) {
      if ([400, 401, 403].indexOf(e.codigo) < 0) throw e;
      var otra = sesion();
      if (vigente(otra) && otra.refresh_token !== s.refresh_token) return otra.access_token;
      guardarSesion(null);
      // Sesión rechazada por el servidor: no queda nada privado en el aparato.
      await borrarCopias();
      if (global.caches) await global.caches.delete('recetario-fotos').catch(function () {});
      throw error('La sesión ha caducado. Entre de nuevo.', 'sesion');
    }
  }
  async function token() {
    var s = sesion();
    if (!s) throw error('Entre de nuevo.', 'sesion');
    if (vigente(s)) return s.access_token;
    if (!renovando) {
      var cerrojo = global.navigator && global.navigator.locks;
      renovando = (cerrojo ? cerrojo.request('recetario.sesion', renovar) : renovar()).finally(function () { renovando = null; });
    }
    return renovando;
  }

  async function api(ruta, opciones) {
    var o = opciones || {};
    var cabeceras = Object.assign({ apikey: CLAVE, Authorization: 'Bearer ' + await token() }, o.headers || {});
    return pedir(ruta, { method: o.method || 'GET', headers: cabeceras, body: o.body });
  }

  async function tabla(nombre, orden) {
    var filas = [], desde = 0;
    for (;;) {
      var trozo = await api('/rest/v1/' + nombre + '?select=*&order=' + orden + '&limit=500&offset=' + desde);
      filas = filas.concat(trozo);
      if (trozo.length < 500) return filas;
      desde += 500;
    }
  }

  // Los textos y botellas de la guía vienen con la app; una ficha editada por el dueño (ya con sus ejemplos en la base) manda sobre ellos.
  async function tablaGuia(orden) {
    var textos = global.GUIA_TEXTOS || {};
    return (await tabla('guia', orden)).map(function (g) {
      var t = g.tipo === 'Familia' && !(g.ejemplos || []).length && textos[g.nombre];
      return t ? Object.assign({}, g, t) : g;
    });
  }

  async function todas() {
    var filas = await tabla('recetas', 'creado.asc,id.asc');
    filas.forEach(function (f) { rutas[f.id] = f.foto; });
    return filas;
  }

  // ---------- Copia en el aparato (para abrir sin conexión o con la base parada) ----------
  var ALMACEN = 'recetario', COPIA = 'copia';
  function abrirAlmacen() {
    return new Promise(function (bien, mal) {
      if (!global.indexedDB) return mal(error('Este navegador no guarda copias.'));
      var r = global.indexedDB.open(ALMACEN, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(COPIA); };
      r.onsuccess = function () { bien(r.result); };
      r.onerror = function () { mal(r.error); };
    });
  }
  async function almacen(modo, fn) {
    var db = await abrirAlmacen();
    return new Promise(function (bien, mal) {
      var t = db.transaction(COPIA, modo), pet = fn(t.objectStore(COPIA));
      t.oncomplete = function () { db.close(); bien(pet && pet.result); };
      t.onerror = t.onabort = function () { db.close(); mal(t.error); };
    });
  }
  function claveCopia() { return String((sesion() || {}).email || '').toLowerCase(); }
  function guardarCopia(datos, quien) {
    if (!quien) return Promise.resolve();
    return almacen('readwrite', function (o) { return o.put({ fecha: new Date().toISOString(), datos: datos }, quien); }).catch(function () {});
  }
  function leerCopia() {
    var quien = claveCopia();
    if (!quien) return Promise.resolve(null);
    return almacen('readonly', function (o) { return o.get(quien); }).catch(function () { return null; });
  }
  function borrarCopias() { return almacen('readwrite', function (o) { return o.clear(); }).catch(function () {}); }

  // Las fichas son lo esencial; si falla una tabla secundaria, la app abre igual y lo dice.
  async function secundaria(promesa, nombre, fallos) {
    try { return await promesa; } catch (e) { if (e.codigo === 'sesion') throw e; fallos.push(nombre); return []; }
  }
  async function estadoEnLinea() {
    // Una cuenta que no esté autorizada recibe cero filas: se avisa en vez de enseñar un libro vacío.
    var quien = claveCopia(), rol = await rpc('mi_rol'), fallos = [];
    var partes = await Promise.all([todas(),
      secundaria(rol === 'propietario' ? tabla('ingredientes', 'nombre.asc,id.asc') : rpc('insumos_equipo'), 'insumos', fallos),
      secundaria(tabla('vinculos', 'clave.asc'), 'enlaces de insumos', fallos), secundaria(tabla('lotes', 'id.asc'), 'lotes', fallos),
      secundaria(tablaGuia('nombre.asc,id.asc'), 'guía', fallos), secundaria(tabla('ofertas', 'creado.asc,id.asc'), 'ofertas', fallos),
      secundaria(tabla('higiene', 'momento.desc,id.desc'), 'higiene', fallos)]);
    var datos = { registros: partes[0], ingredientes: partes[1], vinculos: partes[2], lotes: partes[3], guia: partes[4], ofertas: partes[5], higiene: partes[6], rol: rol || '' };
    // Si la sesión cambió mientras se cargaba, no se guarda nada a nombre de nadie.
    if (claveCopia() !== quien) throw error('La sesión ha cambiado. Entre de nuevo.', 'sesion');
    if (!fallos.length) await guardarCopia(datos, quien);
    if (claveCopia() !== quien) throw error('La sesión ha cambiado. Entre de nuevo.', 'sesion');
    return { datos: datos, aviso: fallos.length ? 'No se ha podido cargar: ' + fallos.join(', ') + '. Las fichas sí están al día.' : '', fecha: new Date().toISOString() };
  }

  // Las fotos guardadas en el aparato son de una sola cuenta: si entra otra, se borran (también sin conexión).
  async function fotosDeEsta() {
    var quien = claveCopia();
    try {
      if (global.localStorage.getItem('recetario.fotosDe') !== quien) {
        // Otra cuenta en este aparato: fuera las fichas y fotos guardadas de la anterior.
        await borrarCopias();
        if (global.caches) await global.caches.delete('recetario-fotos');
        global.localStorage.setItem('recetario.fotosDe', quien);
      }
    } catch (e) { /* sin almacén */ }
  }
  async function estado() {
    var r, sinRed = false;
    await fotosDeEsta();
    try { r = await estadoEnLinea(); } catch (e) {
      if (e.codigo === 'sesion' || (e.codigo !== 'red' && !(e.codigo >= 500))) throw e;
      var copia = await leerCopia();
      if (!copia) throw e;
      sinRed = true;
      r = { datos: copia.datos, fecha: copia.fecha, aviso: '' };
      r.datos.registros.forEach(function (f) { rutas[f.id] = f.foto; });
    }
    var d = r.datos, registros = d.registros;
    var huella = JSON.stringify([registros.map(function (x) { return [x.id, x.actualizado, x.foto]; }),
      d.ingredientes.map(function (i) { return [i.id, i.actualizado]; }), d.vinculos, d.lotes.length,
      d.guia.map(function (g) { return [g.id, g.actualizado]; }), d.ofertas.length]);
    var cambios = ultimaHuella && huella !== ultimaHuella ? 1 : 0;
    ultimaHuella = huella;
    return { registros: registros, ingredientes: d.ingredientes, vinculos: d.vinculos, lotes: d.lotes, guia: d.guia, ofertas: d.ofertas, higiene: d.higiene,
      ajustes: { email: (sesion() || {}).email || '', rol: d.rol || '' }, cambios: cambios, pendientes: 0, aviso: r.aviso,
      sinConexion: sinRed, fechaDatos: r.fecha };
  }

  function limpiar(e) {
    var r = {};
    CAMPOS.forEach(function (c) { r[c] = String(e[c] == null ? '' : e[c]).replace(/\r\n?/g, '\n').trim(); });
    if (!r.nombre) throw error('Falta el nombre.');
    var rinde = String(e.rinde == null ? '' : e.rinde).trim().replace(',', '.');
    if (rinde && !(Number(rinde) > 0)) throw error('«Rinde» tiene que ser un número mayor que cero.');
    r.rinde = rinde ? Number(rinde) : null;
    r.rinde_unidad = e.rinde_unidad || '';
    if (r.rinde && !r.rinde_unidad) throw error('Elija la unidad del rinde.');
    r.origen = e.origen || '';
    r.autor = String(e.autor || '').trim();
    r.enlace = String(e.enlace || '').trim();
    if (r.enlace && !/^https?:\/\//.test(r.enlace)) throw error('El enlace tiene que empezar por https://');
    ['trabajo_min', 'espera_min'].forEach(function (c) {
      var t = String(e[c] == null ? '' : e[c]).trim();
      if (t && !/^\d+$/.test(t)) throw error('Los tiempos van en minutos enteros.');
      r[c] = t ? Number(t) : null;
    });
    r.equipo = Array.isArray(e.equipo) ? e.equipo : [];
    r.secreta = e.secreta === true || e.secreta === 'Sí';
    return r;
  }

  var JSON_DEVUELVE = { 'Content-Type': 'application/json', Prefer: 'return=representation' };

  // Si la ficha cambió en otro aparato desde que se abrió, no se pisa: el servidor solo guarda si «actualizado» sigue igual.
  async function guardar(entrada, base, encima) {
    var cuerpo = limpiar(entrada), filas;
    if (entrada.id) {
      var ruta = '/rest/v1/recetas?id=eq.' + encodeURIComponent(entrada.id);
      var condicion = base && !encima ? '&actualizado=eq.' + encodeURIComponent(base) : '';
      filas = await api(ruta + condicion, { method: 'PATCH', headers: JSON_DEVUELVE, body: JSON.stringify(cuerpo) });
      if (!filas || !filas.length) {
        var actual = await api(ruta + '&select=actualizado');
        if (!actual.length) throw error('Esa ficha ya no existe.');
        if (condicion) throw error('Esta ficha se cambió en otro aparato mientras la editaba.', 'conflicto');
      }
    } else {
      filas = await api('/rest/v1/recetas', { method: 'POST', headers: JSON_DEVUELVE, body: JSON.stringify(cuerpo) });
    }
    if (!filas || !filas.length) throw error('No se ha guardado: su cuenta no tiene permiso.');
    rutas[filas[0].id] = filas[0].foto;
    return { registro: filas[0], conflicto: false, aviso: '' };
  }

  // Versiones anteriores de una ficha (las guarda la base sola en cada cambio; solo las ve el dueño).
  function historial(id) {
    return api('/rest/v1/historial?select=id,momento:fecha,ficha&receta_id=eq.' + encodeURIComponent(id) + '&order=id.desc&limit=30');
  }
  // Al recuperar, «Secreta» se queda en lo más estricto: si una de las dos versiones lo era, sigue siéndolo.
  async function recuperar(id, version, base, secretaActual) {
    var f = version.ficha || {}, d = {};
    CAMPOS.concat(['rinde', 'rinde_unidad', 'origen', 'autor', 'enlace', 'trabajo_min', 'espera_min', 'equipo', 'secreta']).forEach(function (c) { d[c] = f[c]; });
    d.id = id;
    d.secreta = secretaActual === true || f.secreta === true;
    return guardar(d, base, false);
  }

  async function subirFoto(id, dataUrl) {
    var imagen = await (await global.fetch(dataUrl)).blob();
    var camino = id + '/' + Date.now() + '.jpg';
    await api('/storage/v1/object/fotos/' + camino, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: imagen });
    var filas = await api('/rest/v1/recetas?id=eq.' + encodeURIComponent(id),
      { method: 'PATCH', headers: JSON_DEVUELVE, body: JSON.stringify({ foto: camino }) });
    rutas[id] = camino;
    return filas[0];
  }

  // Fotos publicadas cifradas: sin la clave (que solo da la base a quien puede ver la ficha) son ruido.
  var cargas = {};
  function bytes(b64) { return Uint8Array.from(global.atob(b64), function (c) { return c.charCodeAt(0); }); }
  function guion(nombre) {
    if (!cargas[nombre]) {
      cargas[nombre] = new Promise(function (bien, mal) {
        var s = global.document.createElement('script');
        s.src = 'fotos/c/' + nombre + '.js' + global.VERSION_ARCHIVOS;
        s.onload = function () { s.remove(); bien(); };
        s.onerror = function () { s.remove(); delete cargas[nombre]; mal(error('No se pudo cargar la foto.', 'red')); };
        global.document.head.appendChild(s);
      });
    }
    return cargas[nombre];
  }
  async function cifrada(ruta, tipo, archivo) {
    var m = /^cifrada:([0-9a-f]{32}):([A-Za-z0-9+/]{43}=)$/.exec(ruta);
    if (!m) throw error('No se pudo cargar la foto.');
    var nombre = archivo || m[1];
    await guion(nombre);
    var todo = bytes((global.FOTOS_CIFRADAS || {})[nombre] || '');
    var llave = await global.crypto.subtle.importKey('raw', bytes(m[2]), 'AES-GCM', false, ['decrypt']);
    var claro = await global.crypto.subtle.decrypt({ name: 'AES-GCM', iv: todo.slice(0, 12) }, llave, todo.slice(12));
    return new global.Blob([claro], { type: tipo || 'image/jpeg' });
  }

  /** Vídeo de la ficha: el archivo se llama como su foto con una «v» detrás y se abre con la misma clave. */
  async function video(id) {
    var m = /^cifrada:([0-9a-f]{32}):(.+)$/.exec(rutas[id] || '');
    if (!m) throw error('Sin vídeo.');
    return global.URL.createObjectURL(await cifrada(rutas[id], 'video/mp4', m[1] + 'v'));
  }

  async function foto(id) {
    if (!rutas[id]) return '';
    if (rutas[id].indexOf('cifrada:') === 0) return global.URL.createObjectURL(await cifrada(rutas[id]));
    var url = URL_BASE + '/storage/v1/object/authenticated/fotos/' + rutas[id], r;
    try { r = await global.fetch(url, { headers: { apikey: CLAVE, Authorization: 'Bearer ' + await token() } }); }
    catch (e) {
      // Sin conexión y con la sesión por renovar: la foto guardada en el aparato vale igual.
      r = global.caches ? await global.caches.match(url) : null;
      if (!r) throw e;
    }
    if (!r.ok) throw error('No se pudo cargar la foto.');
    return global.URL.createObjectURL(await r.blob());
  }

  async function guardarInsumo(d) {
    var cuerpo = Object.assign({}, d);
    delete cuerpo.id;
    cuerpo.actualizado = new Date().toISOString();
    var filas = await api(d.id ? '/rest/v1/ingredientes?id=eq.' + encodeURIComponent(d.id) : '/rest/v1/ingredientes',
      { method: d.id ? 'PATCH' : 'POST', headers: JSON_DEVUELVE, body: JSON.stringify(cuerpo) })
      .catch(function (e) { throw e.codigo === 409 ? error('Ya hay un insumo con ese nombre.') : e; });
    if (!filas || !filas.length) throw error('No se ha guardado: su cuenta no tiene permiso.');
    return filas[0];
  }

  async function guardarFila(tablaNombre, d, repetido) {
    var cuerpo = Object.assign({}, d);
    delete cuerpo.id;
    cuerpo.actualizado = new Date().toISOString();
    var filas = await api('/rest/v1/' + tablaNombre + (d.id ? '?id=eq.' + encodeURIComponent(d.id) : ''),
      { method: d.id ? 'PATCH' : 'POST', headers: JSON_DEVUELVE, body: JSON.stringify(cuerpo) })
      .catch(function (e) { throw e.codigo === 409 ? error(repetido) : e; });
    if (!filas || !filas.length) throw error('No se ha guardado: su cuenta no tiene permiso.');
    return filas[0];
  }

  async function guardarOferta(d, archivo) {
    var cuerpo = Object.assign({}, d);
    if (archivo) {
      var limpio = archivo.name.normalize('NFD').replace(/[^A-Za-z0-9._-]+/g, '_').slice(-80);
      var camino = Date.now() + '/' + limpio;
      await api('/storage/v1/object/documentos/' + camino, { method: 'POST', headers: { 'Content-Type': archivo.type || 'application/octet-stream' }, body: archivo });
      cuerpo.archivo = camino;
      cuerpo.nombre_archivo = archivo.name.slice(0, 150);
    }
    return api('/rest/v1/ofertas', { method: 'POST', headers: JSON_DEVUELVE, body: JSON.stringify(cuerpo) });
  }

  async function abrirDocumento(camino) {
    var r = await global.fetch(URL_BASE + '/storage/v1/object/authenticated/documentos/' + camino,
      { headers: { apikey: CLAVE, Authorization: 'Bearer ' + await token() } });
    if (!r.ok) throw error('No se pudo abrir el archivo.');
    return global.URL.createObjectURL(await r.blob());
  }

  function rpc(nombre, cuerpo) {
    return api('/rest/v1/rpc/' + nombre, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo || {}) });
  }

  global.servidor = {
    miembros: function () { return rpc('miembros_listar'); },
    ponerMiembro: function (correo) { return rpc('miembro_poner', { correo: correo }); },
    quitarMiembro: function (correo) { return rpc('miembro_quitar', { correo: correo }); },
    crearEnlace: async function (receta, dias, contrasena) {
      var t = await rpc('enlace_crear', { receta: receta, dias: dias, contrasena: contrasena });
      return global.location.origin + global.location.pathname + '#ver=' + t;
    },
    enlaces: function (receta) {
      return api('/rest/v1/enlaces?select=id,caduca,visitas,revocado&order=creado.desc&receta_id=eq.' + encodeURIComponent(receta));
    },
    anularEnlace: function (id) {
      return api('/rest/v1/enlaces?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"revocado":true}' });
    },
    // Sin sesión: quien recibe un enlace no tiene cuenta.
    verCompartida: function (t, contrasena) {
      return pedir('/rest/v1/rpc/ver_compartida', { method: 'POST', headers: { apikey: CLAVE, 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: t, contrasena: contrasena }) });
    },
    notionEstado: function () { return rpc('notion_estado'); },
    notion: function (accion, t) {
      return api('/functions/v1/notion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion: accion, token: t }) });
    },
    guardarGuia: function (d) { return guardarFila('guia', d, 'Ya hay una entrada con ese nombre.'); },
    guardarOferta: guardarOferta,
    abrirDocumento: abrirDocumento,
    guardarInsumo: guardarInsumo,
    vincular: function (clave, destino) {
      return api('/rest/v1/vinculos', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify(Object.assign({ clave: clave }, destino)) });
    },
    apuntarHigiene: function (fila) {
      return api('/rest/v1/higiene', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fila) });
    },
    apuntarLote: function (lote) {
      return api('/rest/v1/lotes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lote) });
    },
    arrancar: estado,
    sincronizar: estado,
    guardar: guardar,
    historial: historial,
    recuperar: recuperar,
    subirFoto: subirFoto,
    foto: foto,
    video: video,
    adjunto: function (ref) { return cifrada(ref, 'application/pdf'); },
    // Copia completa: todo lo de la base más las fotos y documentos en un .zip. avance(texto) va contando.
    exportarCompleto: async function (avance) {
      var enc = new global.TextEncoder(), archivos = [], faltan = [];
      function json(nombre, v) { archivos.push({ nombre: nombre, datos: enc.encode(JSON.stringify(v, null, 1)) }); }
      avance('Fichas y tablas…');
      var copia = { fecha: new Date().toISOString(), version: global.VERSION_WEB || '', recetas: await todas(),
        ingredientes: await tabla('ingredientes', 'nombre.asc'), vinculos: await tabla('vinculos', 'clave.asc'), lotes: await tabla('lotes', 'id.asc'),
        guia: await tabla('guia', 'nombre.asc'), ofertas: await tabla('ofertas', 'creado.asc'), higiene: await tabla('higiene', 'momento.asc') };
      avance('Historial de cambios…');
      copia.historial = await tabla('historial', 'id.asc');
      json('copia.json', copia);
      var conFoto = copia.recetas.filter(function (r) { return r.foto; });
      for (var i = 0; i < conFoto.length; i++) {
        var r = conFoto[i];
        avance('Fotos ' + (i + 1) + ' de ' + conFoto.length + '…');
        try {
          var blob = r.foto.indexOf('cifrada:') === 0 ? await cifrada(r.foto) : await (async function () {
            var x = await global.fetch(URL_BASE + '/storage/v1/object/authenticated/fotos/' + r.foto, { headers: { apikey: CLAVE, Authorization: 'Bearer ' + await token() } });
            if (!x.ok) throw error('sin foto');
            return x.blob();
          })();
          archivos.push({ nombre: 'fotos/' + r.id + '.jpg', datos: new Uint8Array(await blob.arrayBuffer()) });
        } catch (e) { faltan.push('foto de «' + r.nombre + '»'); }
      }
      // PDF de presentación de cada ficha (van cifrados como las fotos).
      var pdfs = [];
      copia.recetas.forEach(function (r) {
        String(r.datos || '').split('\n').forEach(function (l) { var m = /^Presentación: *(cifrada:\S+)$/.exec(l.trim()); if (m) pdfs.push({ r: r, ref: m[1] }); });
      });
      for (var k = 0; k < pdfs.length; k++) {
        avance('PDF ' + (k + 1) + ' de ' + pdfs.length + '…');
        try { archivos.push({ nombre: 'presentaciones/' + pdfs[k].r.id + '.pdf', datos: new Uint8Array(await (await cifrada(pdfs[k].ref, 'application/pdf')).arrayBuffer()) }); }
        catch (e) { faltan.push('PDF de «' + pdfs[k].r.nombre + '»'); }
      }
      var docs = copia.ofertas.filter(function (o) { return o.archivo; });
      for (var j = 0; j < docs.length; j++) {
        avance('Documentos ' + (j + 1) + ' de ' + docs.length + '…');
        try {
          var d = await global.fetch(URL_BASE + '/storage/v1/object/authenticated/documentos/' + docs[j].archivo, { headers: { apikey: CLAVE, Authorization: 'Bearer ' + await token() } });
          if (!d.ok) throw error('sin documento');
          archivos.push({ nombre: 'documentos/' + docs[j].archivo, datos: new Uint8Array(await d.arrayBuffer()) });
        } catch (e) { faltan.push('documento «' + (docs[j].nombre_archivo || docs[j].archivo) + '»'); }
      }
      json('resumen.json', { fecha: copia.fecha, fichas: copia.recetas.length, historial: copia.historial.length, insumos: copia.ingredientes.length,
        guia: copia.guia.length, higiene: copia.higiene.length, fotos: conFoto.length - faltan.filter(function (f) { return /^foto/.test(f); }).length, faltan: faltan });
      return { zip: global.copiaCompleta.zip(archivos), fecha: copia.fecha, fichas: copia.recetas.length, fotos: archivos.filter(function (a) { return /^fotos\//.test(a.nombre); }).length, faltan: faltan };
    },
    exportar: async function () {
      return { fecha: new Date().toISOString(), recetas: await todas(), ingredientes: await tabla('ingredientes', 'nombre.asc'),
        vinculos: await tabla('vinculos', 'clave.asc'), lotes: await tabla('lotes', 'id.asc'),
        guia: await tablaGuia('nombre.asc'), ofertas: await tabla('ofertas', 'creado.asc'), higiene: await tabla('higiene', 'momento.asc') };
    },
    haySesion: function () { return !!sesion(); },
    // Pide al navegador que no borre el acceso guardado en este aparato.
    conservar: function () { try { global.navigator.storage.persist().catch(function () {}); } catch (e) { /* sin esa función sigue igual */ } },
    apuntarAcceso: function (accion, detalle) {
      return api('/rest/v1/accesos', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accion: accion, detalle: String(detalle || '').slice(0, 300) }) });
    },
    accesos: function () { return api('/rest/v1/accesos?select=*&order=momento.desc&limit=200'); },
    enviarEnlace: async function (email) {
      pedido(email);
      var vuelta = global.location.origin + global.location.pathname;
      await autenticar('/otp?redirect_to=' + encodeURIComponent(vuelta), { email: email, create_user: false });
    },
    entrarConFragmento: sesionDeFragmento,
    entrarConPegado: sesionDePegado,
    entrarComoDueno: sesionDeDueno,
    entrar: async function (email, clave) {
      guardarSesion(await autenticar('/token?grant_type=password', { email: email, password: clave }));
    },
    crear: async function (email, clave) {
      pedido(email);
      var r = await autenticar('/signup', { email: email, password: clave });
      if (r && r.access_token) { guardarSesion(r); return true; }
      return false;
    },
    salir: async function () {
      var s = sesion();
      guardarSesion(null);
      await borrarCopias();
      if (global.caches) await global.caches.delete('recetario-fotos').catch(function () {});
      ultimaHuella = '';
      rutas = {};
      if (s) await autenticar('/logout?scope=local', {}, s.access_token).catch(function () {});
    }
  };
})(window);
