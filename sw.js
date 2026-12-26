/* Guarda la app en el aparato para que abra sin conexión.
   - La página: primero la red (4 s como mucho); si no hay, la guardada.
   - Programas y estilos con ?v=: no cambian nunca, se sirven de lo guardado.
   - Fotos y letras: de lo guardado; si no están, de la red y se guardan.
   Las fichas no pasan por aquí: las guarda datos.js en el aparato. Al cerrar sesión se borran las fotos. */
'use strict';
var VERSION = new URL(self.location).searchParams.get('v') || 'sin-version';
var APP = 'recetario-app', FOTOS = 'recetario-fotos', LETRAS = 'recetario-letras';
var ARCHIVOS = ['guia-textos.js', 'datos.js', 'copia.js', 'calculo.js', 'balance.js', 'porque.js', 'prebatch.js', 'laboratorio.js', 'produccion.js',
  'taller.js', 'compartir.js', 'gnomo.js', 'detalle.js', 'app.js', 'actualizar.js', 'estilos.css', 'manifest.webmanifest', 'icono-180.png', 'icono-192.png']
  .map(function (a) { return a + '?v=' + VERSION; });

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(APP).then(function (c) {
    return c.addAll(ARCHIVOS.concat(['./'])).catch(function () { /* sin red al instalar: se guarda al usarla */ });
  }).then(function () { return self.skipWaiting(); }));
});

// Se borra lo de versiones anteriores.
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.open(APP).then(function (c) {
    return c.keys().then(function (claves) {
      return Promise.all(claves.map(function (k) {
        var v = new URL(k.url).searchParams.get('v');
        return v && v !== VERSION ? c.delete(k) : null;
      }));
    });
  }).then(function () { return self.clients.claim(); }));
});

function deLaRed(peticion, cache, clave) {
  return fetch(peticion).then(function (r) {
    if (r && (r.ok || r.type === 'opaque')) { var copia = r.clone(); caches.open(cache).then(function (c) { c.put(clave || peticion, copia); }); }
    return r;
  });
}
function primeroGuardado(peticion, cache) {
  return caches.match(peticion).then(function (g) { return g || deLaRed(peticion, cache); });
}

self.addEventListener('fetch', function (e) {
  var p = e.request;
  if (p.method !== 'GET') return;
  var u = new URL(p.url);
  if (p.mode === 'navigate') {
    var clave = new URL('./', self.location).href;
    e.respondWith(new Promise(function (bien) {
      var hecho = false;
      function con(r) { if (!hecho && r) { hecho = true; bien(r); } }
      var plazo = setTimeout(function () { caches.match(clave).then(con); }, 4000);
      deLaRed(new Request(p.url, { cache: 'no-cache', credentials: 'same-origin' }), APP, clave).then(function (r) { clearTimeout(plazo); con(r); }, function () {
        clearTimeout(plazo);
        caches.match(clave).then(function (g) { con(g || new Response('Sin conexión y sin copia guardada de la app. Ábrala una vez con internet.', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })); });
      });
    }));
    return;
  }
  if (u.origin === self.location.origin) {
    if (/\/version\.js$/.test(u.pathname)) return;
    if (/\/fotos\//.test(u.pathname)) { e.respondWith(primeroGuardado(p, FOTOS)); return; }
    if (u.searchParams.get('v')) { e.respondWith(primeroGuardado(p, APP)); return; }
    return;
  }
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') { e.respondWith(primeroGuardado(p, LETRAS)); return; }
  // Fotos privadas de la base: primero la red, que comprueba el permiso; la guardada solo si no hay conexión.
  // Si el servidor la niega, se borra la copia guardada.
  if (/\/storage\/v1\/object\/authenticated\/fotos\//.test(u.pathname)) {
    e.respondWith(fetch(p).then(function (r) {
      if (r.ok) { var copia = r.clone(); e.waitUntil(caches.open(FOTOS).then(function (c) { return c.put(p, copia); })); }
      else if (r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) {
        e.waitUntil(caches.open(FOTOS).then(function (c) { return c.delete(p, { ignoreVary: true }); }));
      }
      return r;
    }, function () { return caches.match(p).then(function (g) { return g || Response.error(); }); }));
  }
});
