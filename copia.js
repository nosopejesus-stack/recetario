/* Copia completa del recetario en un solo .zip (fichas, historial, insumos, guía, higiene, fotos y documentos)
   y comprobación de una copia guardada. Sin librerías: el zip va sin comprimir, que es lo más seguro de leer. */
(function (global) {
  'use strict';
  var TABLA_CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(b) { var c = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c = TABLA_CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  var utf8 = new TextEncoder();

  /** archivos: [{ nombre, datos: Uint8Array }] → Blob zip (método 0, nombres en UTF-8). */
  function zip(archivos) {
    var partes = [], centro = [], desplazamiento = 0;
    archivos.forEach(function (a) {
      var nombre = utf8.encode(a.nombre), crc = crc32(a.datos), n = a.datos.length;
      var cab = new DataView(new ArrayBuffer(30));
      cab.setUint32(0, 0x04034b50, true); cab.setUint16(4, 20, true); cab.setUint16(6, 0x0800, true);
      cab.setUint32(14, crc, true); cab.setUint32(18, n, true); cab.setUint32(22, n, true); cab.setUint16(26, nombre.length, true);
      partes.push(cab.buffer, nombre, a.datos);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nombre.length, true);
      c.setUint32(42, desplazamiento, true);
      centro.push(c.buffer, nombre);
      desplazamiento += 30 + nombre.length + n;
    });
    var tam = centro.reduce(function (s, x) { return s + x.byteLength; }, 0);
    var fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true);
    fin.setUint32(12, tam, true); fin.setUint32(16, desplazamiento, true);
    return new Blob(partes.concat(centro, [fin.buffer]), { type: 'application/zip' });
  }

  /** Lee un zip sin comprimir y comprueba el CRC de cada archivo. */
  function leerZip(buffer) {
    var v = new DataView(buffer), b = new Uint8Array(buffer), salida = {}, i = buffer.byteLength - 22;
    while (i >= 0 && v.getUint32(i, true) !== 0x06054b50) i--;
    if (i < 0) throw new Error('No es un archivo de copia.');
    var total = v.getUint16(i + 10, true), p = v.getUint32(i + 16, true), dec = new TextDecoder();
    for (var k = 0; k < total; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error('La copia está dañada.');
      var metodo = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true), n = v.getUint32(p + 20, true);
      var largo = v.getUint16(p + 28, true), extra = v.getUint16(p + 30, true), coment = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true);
      var nombre = dec.decode(b.subarray(p + 46, p + 46 + largo));
      if (metodo !== 0) throw new Error('La copia está comprimida con otro programa: use la original.');
      if (local + 30 > b.length || v.getUint32(local, true) !== 0x04034b50) throw new Error('La copia está dañada (cabecera de «' + nombre + '»).');
      if (v.getUint32(local + 14, true) !== crc || v.getUint32(local + 18, true) !== n || v.getUint32(local + 22, true) !== n || v.getUint32(p + 24, true) !== n || v.getUint16(local + 8, true) !== metodo ||
        v.getUint16(local + 26, true) !== largo || dec.decode(b.subarray(local + 30, local + 30 + largo)) !== nombre) throw new Error('La copia está dañada (cabecera de «' + nombre + '»).');
      var ini = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      if (ini + n > b.length) throw new Error('La copia está cortada: falta «' + nombre + '».');
      var datos = b.subarray(ini, ini + n);
      if (crc32(datos) !== crc) throw new Error('El archivo «' + nombre + '» de la copia está dañado.');
      salida[nombre] = datos;
      p += 46 + largo + extra + coment;
    }
    return salida;
  }

  global.copiaCompleta = { zip: zip, leerZip: leerZip, crc32: crc32 };
})(window);
