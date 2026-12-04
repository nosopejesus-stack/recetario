/* El móvil deja la app abierta en memoria y puede seguir enseñando una versión vieja.
   Al abrirla y al volver a ella se mira version.js: si hay una nueva, se recarga sola. */
(function (global) {
  'use strict';
  var doc = global.document, LLAVE = 'version.intentada', mirando = false;
  var actual = ((doc.currentScript && doc.currentScript.src.split('?v=')[1]) || '');
  // Solo se recarga donde no se pierde nada: la carta o una sección sin búsqueda, o el acceso con los campos vacíos.
  function seguro() {
    if (global.location.hash || doc.querySelector('.servicio, .cocina')) return false;
    var acceso = doc.querySelector('.acceso');
    if (acceso) return ![].some.call(acceso.querySelectorAll('input'), function (i) { return i.value; }) && !acceso.querySelector('button:disabled');
    var busqueda = doc.querySelector('.hero ~ .buscar input');
    return !!busqueda && !busqueda.value;
  }
  function comprobar() {
    if (mirando || doc.hidden) return;
    mirando = true;
    var s = doc.createElement('script');
    s.src = 'version.js?t=' + Date.now();
    s.onload = function () {
      mirando = false; s.remove();
      var nueva = global.VERSION_WEB;
      if (!actual || !nueva || nueva === actual || !seguro()) return;
      try {
        if (global.sessionStorage.getItem(LLAVE) === nueva) return;
        global.sessionStorage.setItem(LLAVE, nueva);
      } catch (e) { return; }
      global.location.replace(global.location.pathname + '?v=' + encodeURIComponent(nueva));
    };
    s.onerror = function () { mirando = false; s.remove(); };
    doc.head.appendChild(s);
  }
  doc.addEventListener('visibilitychange', comprobar);
  global.addEventListener('pageshow', comprobar);
  comprobar();
})(window);
