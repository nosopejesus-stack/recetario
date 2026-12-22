/* El porque de cada tecnica: que pasa, como hacerlo bien y lo que no se debe hacer nunca. */
(function (global) {
  'use strict';
  var C = typeof module !== 'undefined' && module.exports ? require('./calculo.js') : global.calculo;

  var POLVO = [
    'COAGULA SIN ÁCIDO',
    'En la leche líquida las micelas de caseína tienen carga negativa y se repelen: para que cuajen hay que bajar el pH hasta su punto isoeléctrico, en torno a 4,6, con cítricos u otro ácido. Por eso solo sirve para sours y ponches. En la leche en polvo, el calor y el secado por atomización desnaturalizan en parte las proteínas del suero (como la β-lactoglobulina) y alteran la cubierta y el equilibrio mineral de la caseína. Al rehidratarla es mucho más inestable: el etanol, que deshidrata la capa que la protege, y un ligero choque térmico bastan para precipitarla. Así se clarifican cócteles secos y de puro alcohol, como un Old Fashioned o un Negroni, sin tocar su pH ni su sabor.',
    '',
    'SE PUEDE TOSTAR EN SECO',
    'Sin agua libre se tuesta en horno o sartén. La reacción de Maillard entre la lactosa y los aminoácidos (sobre todo la lisina) crea pirazinas, furanos y lactonas: mantequilla tostada, caramelo y frutos secos. Con leche líquida no se llega a ese tostado sin evaporarla o quemar los sólidos.',
    '',
    'DILUCIÓN Y FILTRO A MEDIDA',
    'La leche líquida es alrededor de un 87 % agua, que rebaja el grado y el aroma del lote. Con polvo tú decides cuánta agua entra, o la rehidratas con un líquido de la propia receta (té, infusión, zumo o vino generoso) y no añades agua de fuera. Además puedes subir la proteína por encima del 3,2 % de la leche fresca: la cuajada queda más densa y atrapa mejor taninos, polifenoles astringentes y partículas.',
    '',
    'QUÉ LECHE EN POLVO USAR',
    'Entera y normal, sin aditivos. La instantánea con lecitina de soja estabiliza de más la grasa en el agua y dificulta que corte limpio. Haz siempre antes una prueba de 100 ml con la que tengas.'
  ].join('\n');

  var CLARIFICA = /clarific|milk ?wash|milk ?washed|milk punch|leche en polvo/;
  var REGLAS = [];
  /** donde: n nombre, i ingredientes, p pasos, t tecnica, g hielo y garnish. para: 'coctel', 'produccion' o vacio. */
  function regla(donde, patron, titulo, texto, nunca, para, ademas) {
    REGLAS.push({ donde: donde, re: new RegExp(patron), titulo: titulo, texto: texto, nunca: nunca, para: para || '', ademas: ademas || null });
  }

  // ---------- Clarificar ----------
  regla('nip', 'leche en polvo', 'Clarificar con leche en polvo', POLVO,
    ['Usar leche en polvo instantánea con lecitina: no corta limpio.', 'Dar por hecho que en proporción normal diluye menos: lleva la misma agua que la líquida.', 'Montar un lote grande sin la prueba de 100 ml.', 'Quitar «leche» de los alérgenos porque el cóctel se vea transparente.']);
  regla('nip', 'leche|milk ?wash|milk punch|yogh?o?urt|yogur', 'Clarificar con lácteo, paso a paso',
    'Las micelas de caseína tienen carga negativa y se repelen. Cuando el pH baja hasta unos 4,6 pierden la carga, se juntan y forman una red. Esa red atrapa color, tanino y partículas, y el líquido sale limpio. El suero, que no cuaja, se queda y le da esa boca redonda y sedosa.\n\nCómo hacerlo: vierte el cóctel en hilo sobre el lácteo, remueve muy suave, deja reposar en frío y cuela sin tocar. Lo primero que sale turbio vuelve a pasar por los mismos grumos.',
    ['Echar la leche sobre el cóctel: se corta en grumos pequeños y filtra mal.', 'Batir o remover fuerte cuando ya ha cuajado: rompes la red y enturbias.', 'Apretar la tela o el papel para ir más deprisa.', 'Olvidar declarar «leche»: sigue ahí aunque no se vea.'],
    '', function (todo) { return CLARIFICA.test(todo); });
  regla('ip', '\\bagar', 'Agar-agar',
    'Es un polisacárido de algas rojas. Solo se hidrata cerca de la ebullición y gelifica al bajar de unos 35-40 °C. Forma una red: si estás clarificando, retiene la pulpa y al romperla suelta el líquido limpio; si estás espesando, te deja un gel firme que aguanta el frío.',
    ['Echarlo sin hervir: no se hidrata y no cuaja.', 'Verter el zumo muy frío sobre el agar caliente: cuaja a grumos antes de mezclarse.', 'Pesarlo a ojo: va en décimas de gramo.', 'Apretar el gel roto para sacar más cuando clarificas: sale turbio.']);
  regla('ip', 'pectinasa|pectinex', 'Pectinasa',
    'La pectina es la fibra que mantiene la pulpa flotando y da la turbidez. La enzima la corta, baja la viscosidad y los sólidos caen: filtra más claro y sacas más. Trabaja mejor templada, y la dosis depende del producto, así que manda su etiqueta.',
    ['Hervir la mezcla mientras actúa: la enzima se destruye.', 'Poner mucha más «por si acaso»: no clarifica mejor y puede notarse en boca.', 'Usarla sin leer si es líquida o en polvo: la dosis cambia mucho.']);
  regla('p', 'integrar la clara|clara de huevo y dejar cuajar', 'Clarificar con clara',
    'Con el calor, las proteínas de la clara se desnaturalizan, forman una red y se llevan las partículas finas, igual que en un consomé.',
    ['Remover cuando la clara ya ha cuajado.', 'Hervir a borbotones: la red se rompe y vuelve a enturbiar.', 'Olvidar declarar «huevo».']);
  regla('p', 'superbag|papel de pescado|filtro de cafe|por papel|tela', 'Filtrar al clarificar',
    'Aquí la paciencia es la técnica. El poso que se va formando es el verdadero filtro: por eso las primeras gotas turbias se devuelven y a partir de ahí sale limpio.',
    ['Apretar o retorcer la tela: empujas partículas finas.', 'Mover el colador mientras gotea.', 'Tirar el primer filtrado turbio en vez de devolverlo.'],
    '', function (todo) { return CLARIFICA.test(todo) || /\bagar/.test(todo); });
  regla('p', 'apretando', 'Colar apretando',
    'Cuando lo que quieres es sacar todo el jugo de la pulpa, y no clarificar, apretar es lo correcto: ganas rendimiento y sabor.',
    ['Apretar si lo que buscas es un líquido transparente: para eso va otro filtrado sin presión.']);

  // ---------- Calor, tiempo e infusiones ----------
  regla('p', '60 ?°|60 grados', 'Infusionar a unos 60 °C',
    'A esa temperatura los aromas pasan deprisa al líquido sin que se cuezan. Lejos de la ebullición se van menos aromas volátiles y salen menos taninos amargos.',
    ['Dejarlo hervir.', 'Alargar «para que sepa más»: aparece amargor. Mejor más producto que más tiempo.']);
  regla('p', 'sin hervir|no hervir', 'Sin hervir',
    'Si hierve, se evapora agua: el dulzor sube y cada tanda te sale distinta. Además se van los aromas frescos y el azúcar empieza a oscurecer.',
    ['Subir el fuego para acabar antes.', 'Dejar el cazo sin vigilar.']);
  regla('p', 'infundir 30 minutos', 'Infusión corta a temperatura ambiente',
    'En media hora el vino y el licor cogen color y aroma sin llegar a extraer amargor. Se cuela en cuanto está en su punto y se guarda en frío, porque el fino se oxida deprisa una vez abierto.',
    ['Dejarlo infundiendo «para que sepa más» sin probar.', 'Guardarlo a temperatura ambiente.'], 'produccion');
  regla('p', 'tostar|tatemar|tatemado', 'Tostar o tatemar',
    'El calor seco libera los aceites y activa la reacción de Maillard y la caramelización: aparecen sabores que en crudo no existen.',
    ['Tostar a fuego fuerte: se quema por fuera y amarga todo.', 'Poner especias ya molidas en la sartén: se queman en segundos.']);
  regla('p', 'macerar|reposar (toda )?(la|una) noche|48 horas', 'Dejar reposar',
    'El tiempo en frío saca el sabor con suavidad y deja que las partículas se asienten solas.',
    ['Dejarlo sin tapar ni etiquetar.', 'Macerar fruta fresca a temperatura ambiente.'], 'produccion');
  regla('p', 'por debajo de 40|bajo de 40|menos de 40', 'El ácido entra en templado',
    'El zumo y los ácidos pierden frescura con el calor, así que esperamos a que la mezcla esté templada.',
    ['Añadirlo con el cazo al fuego.']);
  regla('p', 'congelador|congelar|abatidor', 'Congelar',
    'Fija la forma y, en los geles, al descongelar sobre el filtro el líquido sale claro y los sólidos se quedan.',
    ['Descongelar a temperatura ambiente: siempre en nevera.', 'Volver a congelar lo ya descongelado.'], 'produccion');

  // ---------- Azúcar, ácido y sal ----------
  regla('ni', 't\\.?p\\.?t|1:1', 'Sirope 1:1',
    'Mitad azúcar y mitad agua, unos 50 °Brix. Fluye bien y se integra en frío. Como lleva bastante agua dura poco: cuenta alrededor de un mes en nevera.',
    ['Medir el azúcar a ojo.', 'Guardarlo sin fecha.', 'Usarlo si está turbio o con hilos.']);
  regla('ni', '2:1', 'Sirope 2:1',
    'Unos 66 °Brix. El azúcar retiene el agua y deja menos a los microorganismos, por eso dura más. Endulza con menos líquido y da más cuerpo.',
    ['Cambiarlo por 1:1 con la misma medida: el trago queda mucho más dulce o más flojo.']);
  regla('n', '^sirope', 'Sirope hecho en casa',
    'Con el azúcar ya disuelto se integra en frío y el dulzor lo controlas tú. Si anotas proporción y fecha, cada tanda sale igual.',
    ['Embotellar en un envase sin desinfectar.', 'Rellenar una botella con sirope viejo dentro.'], 'produccion');
  regla('i', 'panela|chancaca|miel', 'Panela o miel',
    'No solo endulzan: traen su sabor (melaza, caramelo, flores) y más cuerpo que el azúcar blanco.',
    ['Sustituirlas por azúcar sin probar: cambia el sabor del cóctel.']);
  regla('i', 'acido citrico|acido malico|acido ascorbico|supasawa', 'Acidez añadida',
    'Te da una acidez exacta y siempre igual, sin enturbiar y sin oxidarse como el zumo.',
    ['Pesar el ácido sin báscula de décimas.', 'Respirar el polvo o tocarte los ojos con las manos manchadas.']);
  regla('i', '(?:^|\\W)sal(?:$|\\W)|salina|maldon', 'Una pizca de sal',
    'El sodio baja la percepción del amargor y, al bajar, la fruta y el dulzor se notan más. No tiene que saber salado.',
    ['Echar de golpe: lo que sobra no se puede quitar.']);

  // ---------- Texturas y gas ----------
  regla('ip', 'sifon|n2o|n₂o|pro espuma', 'Sifón y N₂O',
    'El gas se disuelve a presión, sobre todo en la grasa, y al salir se expande en miles de burbujas que sujetan la grasa o las proteínas. En frío la espuma aguanta mucho más.',
    ['Abrir el sifón sin purgar todo el gas.', 'Pasar de la capacidad o de las cargas del fabricante.', 'Meter líquido sin colar: atasca la boquilla.', 'Apuntar a alguien al purgar.']);
  regla('i', 'albumina', 'Albúmina en polvo',
    'Es la proteína de la clara sin su agua: espuma estable, se pesa exacta y es más segura que la clara cruda.',
    ['Echarla toda de golpe en el líquido: hace grumos. Disuélvela primero en una parte.', 'Olvidar declarar «huevo».']);
  regla('i', 'alginato|gluconolactato', 'Esferificación',
    'El calcio une las cadenas de alginato y forma una piel fina con el centro líquido. Mientras estén en contacto la piel sigue engordando; el enjuague lo frena.',
    ['Usar el baño recién batido: las burbujas deforman las esferas, déjalo reposar.', 'Dejarlas de más en el baño: se vuelven gomosas.', 'Juntar calcio y alginato en el mismo recipiente antes de tiempo.']);
  regla('i', 'xantana|gelcrem', 'Xantana y espesantes en frío',
    'Dan cuerpo sin calor y mantienen las partículas en suspensión. Con muy poca cantidad basta.',
    ['Echarla en montón: flota y hace grumos. Va en lluvia y con la batidora en marcha.', 'Pasarte: queda una textura babosa.']);
  regla('p', 'carbonat|co2|manometro', 'Carbonatar',
    'Cuanta más presión, más gas se disuelve (ley de Henry), y el frío lo retiene. Las partículas y el aire son donde nacen las burbujas de golpe: de ahí la espuma.',
    ['Carbonatar caliente, turbio o con pulpa.', 'Usar botellas o tapones que no sean para presión.', 'Llenar más de tres cuartos.', 'Abrir de golpe.']);

  regla('ip', 'tonka', 'Haba tonka',
    'Huele a vainilla, almendra y heno, y con muy poco llena toda la preparación. Lleva cumarina, que la normativa limita en alimentos, así que se usa solo una pasada rallada.',
    ['Poner más «para que se note».', 'Dejar el haba entera infusionando sin controlar la cantidad.']);

  // ---------- Preparaciones de apoyo ----------
  regla('ni', 'prebatch|premix|^base ', 'Premezclar en botella',
    'Con la mezcla hecha, todas las copas salen iguales y el servicio va mucho más rápido: mides una vez en lugar de cinco.',
    ['Meter cítrico fresco o gas en una mezcla para guardar días.', 'Guardar la botella sin nombre, fecha y alérgenos.', 'Servir sin mover antes la botella si lleva algo que se asienta.']);
  regla('ni', 'tintura|vodka de vainilla|vainilla.*vodka|vodka.*vainilla', 'Infusionar en alcohol',
    'El alcohol disuelve aceites y resinas que el agua no saca, y además conserva. Prueba a menudo: pasado el punto aparece el amargor.',
    ['Olvidarlo días sin probar.', 'Usar plantas que no sean de uso alimentario.']);
  regla('n', 'cafe frio', 'Café preparado antes',
    'Frío no derrite el hielo de golpe y el trago mantiene la textura. Pierde aroma con los días, así que tandas pequeñas.',
    ['Meterlo caliente y tapado en la nevera.', 'Alargarlo más de lo que marca la ficha.']);

  // ---------- Cócteles ----------
  regla('tp', 'agitad|shake|boston', 'Por qué se agita',
    'El hielo en movimiento enfría y diluye muy deprisa, une zumos, siropes, nata o huevo y mete aire. En unos 10-15 segundos está casi a su temperatura final.',
    ['Agitar con gas dentro.', 'Agitar con poco hielo o hielo mojado: te queda aguado y templado.', 'Dejar la coctelera esperando con el hielo.'], 'coctel');
  regla('tp', 'removid|stir|mezclador', 'Por qué se remueve',
    'Con destilados, vinos y licores no hay nada que emulsionar. Remover enfría y diluye con calma, y el trago queda transparente y sedoso.',
    ['Agitarlo «para ir más rápido»: lo enturbias y le metes burbujas.', 'Colar sin probar: la dilución es parte de la receta.'], 'coctel');
  regla('t', 'directo|build', 'Por qué se monta en el vaso',
    'Los tragos largos y los que llevan gas se hacen sobre el hielo para no perder burbuja; siguen diluyéndose mientras se beben.',
    ['Remover con fuerza si lleva gas.', 'Montar en un vaso caliente.'], 'coctel');
  regla('tp', 'licu|batidora|hielo picado', 'Hielo picado o licuado',
    'Enfría y diluye muy deprisa y da textura granizada, que equilibra lo muy dulce o intenso.',
    ['Triturar de más: acaba en agua.', 'Forzar la batidora con hielo grande si no está preparada.'], 'coctel');
  regla('tp', 'doble colad|colado fino|doble colar', 'Doble colado',
    'El segundo colador se queda las esquirlas de hielo y la pulpa: la textura queda limpia y no cambia en la copa.',
    ['Apretar la pulpa contra el colador fino para que pase.'], 'coctel');
  regla('i', 'clara de huevo|yema', 'Huevo',
    'La proteína de la clara hace la espuma y suaviza la acidez; la yema da cuerpo y cremosidad.',
    ['Usar huevo sin pasteurizar o con la cáscara rota.', 'Dejar la clara fuera de nevera durante el servicio.', 'No avisar al cliente de que lleva huevo.'], 'coctel');
  regla('i', 'zumo de (lima|limon)', 'Cítrico del día',
    'El zumo de lima o limón cambia en pocas horas. Exprimido del día te da la acidez y el aroma que esperas.',
    ['Mezclar zumo de ayer con el de hoy.'], 'coctel');
  regla('i', 'angostura|peychaud|bitter de|bitter aromatico', 'Unos golpes de bitter',
    'En muy poca cantidad unen los sabores y les dan fondo, como el aliño en un plato.',
    ['Fiarte del golpe con botellas distintas: cada tapón suelta una cantidad.'], 'coctel');
  regla('i', 'champan|prosecco|espumoso|cava|soda|tonica|ginger', 'El gas, al final',
    'Si lo agitas o lo remueves fuerte pierde la burbuja. Se añade en el vaso y se integra con un solo movimiento.',
    ['Meterlo en la coctelera.', 'Verterlo desde muy alto.'], 'coctel');
  regla('g', 'bloque|cubo (liso )?[45]|rectangular|esfera|hielo grande', 'Hielo grande',
    'Un bloque tiene menos superficie que varios cubitos, así que se derrite más despacio y el trago aguanta sin aguarse.',
    ['Verter sobre él recién salido del congelador: se agrieta; deja que atempere.', 'Cogerlo con la mano.'], 'coctel');
  regla('g', 'sin hielo', 'Servido sin hielo',
    'Ya sale frío y diluido de la coctelera o del vaso mezclador; la copa se enfría antes para que no suba la temperatura.',
    ['Servir en copa templada o recién salida del lavavajillas.'], 'coctel');
  regla('g', 'piel|twist|zest', 'La piel del cítrico',
    'Al exprimirla sobre la copa suelta aceites que se huelen antes de beber y cambian cómo sabe.',
    ['Usar piel con mucha parte blanca: amarga.', 'Exprimirla lejos de la copa.'], 'coctel');

  function explicar(r) {
    if (r.tipo === 'Método') return [];
    var campos = { n: r.nombre, i: r.ingredientes, p: r.pasos, t: r.tecnica, g: [r.hielo, r.garnish].join(' · ') };
    function limpio(k) { return C.normal(String(campos[k] || '').replace(/\n/g, ' · ')); }
    var coctel = r.tipo === 'Cóctel' || r.tipo === 'Propuesta';
    var todo = ['n', 'i', 'p'].map(limpio).join(' · ');
    return REGLAS.filter(function (x) {
      if (x.para === 'coctel' && !coctel) return false;
      if (x.para === 'produccion' && coctel) return false;
      var texto = x.donde.split('').map(limpio).join(' · ');
      return x.re.test(texto) && (!x.ademas || x.ademas(todo, r));
    }).map(function (x) { return { titulo: x.titulo, texto: x.texto, nunca: x.nunca }; });
  }

  var api = { explicar: explicar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.porque = api;
})(typeof window === 'undefined' ? this : window);
