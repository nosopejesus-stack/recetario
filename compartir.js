/* Compartir con enlace, PDF con marca de agua, vista de un enlace recibido, equipo y Notion. */
(function (global) {
  'use strict';
  var NOMBRE = 'Recetario';

  global.compartir = function (h) {
    var el = h.el;
    function nota(t, clase) { return el('p', { 'class': clase || 'ayuda', texto: t }); }
    function boton(texto, fn, clase) { return el('button', { 'class': clase || 'btn mini', type: 'button', texto: texto, onclick: fn }); }
    var serie = 0;
    function campo(etiqueta, nodo) {
      nodo.id = 'c_' + (++serie);
      return el('div', {}, [el('label', { 'for': nodo.id, texto: etiqueta }), nodo]);
    }
    function lineas(t) { return String(t || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }

    /** La receta en papel: la usan el PDF y la vista de un enlace. Sin costes ni notas. */
    function hoja(r) {
      var z = el('article', { 'class': 'hoja' }, [el('h1', { texto: r.nombre }), el('p', { 'class': 'ayuda', texto: [r.resumen, r.tecnica].filter(Boolean).join(' · ') })]);
      function lista(titulo, texto, numerada) {
        if (!lineas(texto).length) return;
        z.appendChild(el('h3', { texto: titulo }));
        z.appendChild(el(numerada ? 'ol' : 'ul', {}, lineas(texto).map(function (l) { return el('li', { texto: l }); })));
      }
      lista('Receta', r.ingredientes);
      lista('Elaboración', r.pasos, true);
      lista('Botella de prebatch', r.botella);
      lista('Montaje con prebatch', r.pasos_botella, true);
      [['Vaso', r.vaso], ['Hielo', r.hielo], ['Garnish', r.garnish], ['Alérgenos', r.alergenos]].forEach(function (p) {
        if (p[1]) z.appendChild(el('p', {}, [el('b', { texto: p[0] + ': ' }), p[1]]));
      });
      return z;
    }
    function marcaDeAgua(texto) {
      var capa = el('div', { 'class': 'agua', 'aria-hidden': 'true' });
      for (var i = 0; i < 18; i++) capa.appendChild(el('span', { texto: texto }));
      return capa;
    }

    function pdf(r, email) {
      var anterior = document.querySelector('.impresion');
      if (anterior) anterior.remove();
      var marca = NOMBRE + ' · ' + (email || '') + ' · ' + new Date().toLocaleDateString('es-ES') + ' · confidencial';
      var capa = el('div', { 'class': 'impresion' }, [marcaDeAgua(marca), hoja(r)]);
      document.body.appendChild(capa);
      document.body.classList.add('imprimiendo');
      function limpiar() { document.body.classList.remove('imprimiendo'); capa.remove(); global.removeEventListener('afterprint', limpiar); }
      global.addEventListener('afterprint', limpiar);
      h.avisar('En el cuadro de impresión elija «Guardar como PDF».', true);
      setTimeout(function () { global.print(); }, 150);
    }

    /** Bloque «Compartir» de la ficha. */
    function bloque(r) {
      var dias = el('select', {}, [['1', '1 día'], ['7', '7 días'], ['30', '30 días'], ['90', '90 días']].map(function (o) { return el('option', { value: o[0], texto: o[1] }); }));
      dias.value = '7';
      var clave = el('input', { type: 'text', autocomplete: 'off', placeholder: 'Opcional, 6 o más' });
      var salida = el('div'), activos = el('div');
      function pintarActivos() {
        h.llamar('enlaces', r.id).then(function (lista) {
          activos.textContent = '';
          lista.filter(function (e) { return !e.revocado && new Date(e.caduca) > new Date(); }).forEach(function (e) {
            activos.appendChild(el('div', { 'class': 'paso-plan' }, [
              el('span', { texto: 'Caduca el ' + new Date(e.caduca).toLocaleDateString('es-ES') + ' · ' + e.visitas + ' visitas' }),
              boton('Anular', function () { h.llamar('anularEnlace', e.id).then(function () { h.avisar('Enlace anulado.'); pintarActivos(); }, h.fallo); }, 'liga')
            ]));
          });
        }, function () {});
      }
      var crear = boton('Crear enlace de solo lectura', function () {
        crear.disabled = true;
        h.llamar('crearEnlace', r.id, Number(dias.value), clave.value.trim()).then(function (url) {
          crear.disabled = false;
          salida.textContent = '';
          var campoUrl = el('input', { type: 'text', readonly: '', 'aria-label': 'Enlace' });
          campoUrl.value = url;
          salida.appendChild(nota('Cópielo ahora: no se puede volver a ver.'));
          salida.appendChild(campoUrl);
          salida.appendChild(boton('Copiar', function () {
            campoUrl.select();
            navigator.clipboard.writeText(url).then(function () { h.avisar('Copiado.'); }, function () { h.avisar('Selecciónelo y cópielo a mano.'); });
          }, 'btn borde mini'));
          pintarActivos();
        }, function (e) { crear.disabled = false; h.fallo(e); });
      });
      pintarActivos();
      return el('div', { 'class': 'bloque compartir' }, [el('h3', { texto: 'Compartir' }),
        nota(r.secreta ? 'Receta secreta: piense bien a quién se la manda.' : 'Quien tenga el enlace ve la receta, sin costes ni notas.'),
        el('div', { 'class': 'lote' }, [campo('Caduca en', dias), campo('Contraseña', clave)]), crear, salida, activos]);
    }

    /** Pantalla para quien recibe un enlace: no necesita cuenta. */
    function recibida(app, token) {
      document.body.classList.add('fuera');
      function pedir(clave) {
        app.textContent = '';
        app.appendChild(el('p', { 'class': 'cargando', texto: 'Abriendo la receta…' }));
        h.llamar('verCompartida', token, clave || '').then(function (res) {
          app.textContent = '';
          if (res.estado === 'ok') {
            app.appendChild(el('div', { 'class': 'recibida' }, [marcaDeAgua(NOMBRE + ' · copia compartida · confidencial'), hoja(res.receta),
              nota('Enlace válido hasta el ' + new Date(res.caduca).toLocaleDateString('es-ES') + '.')]));
            return;
          }
          if (res.estado === 'clave') {
            var c = el('input', { type: 'password', placeholder: 'Contraseña', 'aria-label': 'Contraseña' });
            var f = el('form', { 'class': 'formulario' }, [el('h2', { texto: 'Receta protegida' }),
              res.mala ? nota('Contraseña incorrecta.', 'alerta') : null, c, el('p', {}, [el('button', { 'class': 'btn', type: 'submit', texto: 'Ver' })])]);
            f.addEventListener('submit', function (ev) { ev.preventDefault(); pedir(c.value); });
            app.appendChild(f);
            return;
          }
          app.appendChild(el('p', { 'class': 'cargando', texto: 'Este enlace no existe, ha caducado o se ha anulado.' }));
        }, function (e) {
          app.textContent = '';
          app.appendChild(el('p', { 'class': 'cargando', texto: 'No se ha podido abrir: ' + e.message }));
        });
      }
      pedir('');
    }

    // ---------- Equipo ----------
    function equipo() {
      var lista = el('div'), correo = el('input', { type: 'email', placeholder: 'Correo de la persona', 'aria-label': 'Correo de la persona' });
      function pintar() {
        h.llamar('miembros').then(function (ms) {
          lista.textContent = '';
          ms.forEach(function (m) {
            lista.appendChild(el('div', { 'class': 'paso-plan' }, [el('span', { texto: m.email + ' · ' + (m.rol === 'propietario' ? 'Propietario' : 'Equipo') }),
              m.rol === 'staff' ? boton('Quitar', function () { h.llamar('quitarMiembro', m.email).then(pintar, h.fallo); }, 'liga') : null]));
          });
        }, h.fallo);
      }
      pintar();
      return el('div', { 'class': 'panel' }, [el('h3', { texto: 'Equipo' }),
        nota('Ven recetas y cantidades, y apuntan lotes. No ven recetas secretas, precios ni ofertas, y no editan ni comparten.'),
        lista, correo, el('p', {}, [boton('Dar acceso', function () {
          if (!correo.value.trim()) return;
          h.llamar('ponerMiembro', correo.value.trim()).then(function () {
            correo.value = ''; pintar();
            h.avisar('Hecho. Esa persona entra con «Crear mi acceso» usando ese correo.', true);
          }, h.fallo);
        })])]);
    }

    // ---------- Notion ----------
    function notion() {
      var estado = el('div'), token = el('input', { type: 'password', autocomplete: 'off', placeholder: 'ntn_…', 'aria-label': 'Token de Notion' });
      function resumen(r) {
        return 'Notion al día: ' + r.subidas + ' subidas, ' + (r.traidas + r.nuevas) + ' traídas' + (r.pendientes ? ', quedan ' + r.pendientes + ': pulse otra vez' : '') + '.';
      }
      var copiar = boton('Sincronizar ahora', function () {
        copiar.disabled = true; h.avisar('Sincronizando…', true);
        h.llamar('notion', 'sincronizar').then(function (r) { copiar.disabled = false; h.avisar(resumen(r), true); h.recargarSinPintar(); pintar(); },
          function (e) { copiar.disabled = false; h.fallo(e); });
      });
      function pintar() {
        h.llamar('notionEstado').then(function (e) {
          estado.textContent = '';
          estado.appendChild(nota(e.conectado ? 'Conectado.' + (e.sync ? ' Última copia: ' + new Date(e.sync).toLocaleString('es-ES') : '') : 'Sin conectar.'));
          if (/^https:\/\//.test(e.url || '')) estado.appendChild(el('p', {}, [el('a', { href: e.url, target: '_blank', rel: 'noopener noreferrer', texto: 'Abrir en Notion' })]));
          if (e.conectado) estado.appendChild(el('p', {}, [copiar]));
        }, h.fallo);
      }
      pintar();
      var conectar = boton('Conectar Notion', function () {
        conectar.disabled = true; h.avisar('Conectando y copiando. La primera vez tarda uno o dos minutos…', true);
        h.llamar('notion', 'conectar', token.value.trim()).then(function (r) { conectar.disabled = false; token.value = ''; h.avisar(resumen(r), true); pintar(); },
          function (e) { conectar.disabled = false; h.fallo(e); });
      });
      return el('div', { 'class': 'panel' }, [el('h3', { texto: 'Notion' }), estado,
        nota('Las recetas secretas no se copian. Lo que cambie en Notion llega aquí al sincronizar.'), token, el('p', {}, [conectar])]);
    }

    return { pdf: pdf, bloque: bloque, recibida: recibida, equipo: equipo, notion: notion };
  };
})(window);
