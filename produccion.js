/* Motor de «Mi producción»: qué se hace, con qué cantidades, cuánto sale y cuál es la mejor forma.
   Funciones puras, sin pantalla ni red.

   De dónde salen las cifras (leídas en la página original salvo donde se dice):
   - Agar 0,2 %, templado, 69-80 % de rendimiento; enzima 2 g/kg; gel fluido 0,6-1,2 %: Dave Arnold, cookingissues.com.
   - Milk punch, leche 25 % y reposo de 15 min: Campari Academy. Cítrico deshidratado: Campari Academy.
   - Oleo saccharum, 50 g de azúcar por limón y 4-6 h: Jeffrey Morgenthaler. Shrub 1:1:1 y 2:1:1: UC ANR (Univ. de California).
   - Fat wash: 60 ml por botella de 70 cl (Difford's), desde el 3 % (Whisky Advocate). Infusión en frío, sous-vide y carbonatación: Punch.
   - Esferas inversas: calcio 1 %, alginato 0,5-0,7 %, reposo 1 h: Modernist Pantry. Espuma: Difford's y manual de iSi.
   - Super juice: calculadora publicada por el autor de dalmatian-harp-jlgm.squarespace.com. Aire de lecitina: extracto de búsqueda (Tales of the Cocktail, Diageo Bar Academy).
   - Conservación de siropes: prueba de Alcademics, que su autor llama no científica.
   - Lo demás sale de los métodos y producciones del propio recetario. Donde no hay referencia de rendimiento, no se juzga. */
(function (global) {
  'use strict';

  // El azúcar disuelto ocupa unos 0,62 ml por gramo: 500 g + 500 ml dan unos 810 ml.
  var AZ = 0.62;
  var GRUPOS = ['Siropes y cordiales', 'Zumos y acidez', 'Clarificar', 'Trabajar destilados', 'Espumas, geles y esferas', 'Garnish', 'Botella y servicio', 'Otra'];

  /* Papel de cada ingrediente (c = clave):
     base: el que manda · k: parte recomendada sobre la base (número o función) · rg: margen correcto sobre la base (o función que da cifras)
     alt: grupo de alternativas (se usa la que se rellene) · suave: si falta no se avisa · liq: vale igual en ml que en g
     re: con qué palabras se reconoce en una receta · resto: recoge lo que no se reconozca */
  var TIPOS = [
    { id: 'sirope11', grupo: 0, nombre: 'Sirope 1:1', tanda: 500, sale: 'ml', metodo: 'Siropes 1:1 y 2:1', brix: true,
      roles: [{ c: 'azucar', n: 'Azúcar o panela', u: 'g', base: true, re: /azucar|panela|glucosa/ },
        { c: 'agua', n: 'Agua', u: 'ml', k: 1, rg: [0.95, 1.05], liq: true, resto: true, re: /agua/, poco: 'Con menos agua queda más dulce y espeso que un 1:1.', mucho: 'Con más agua queda flojo y aguanta menos.' }],
      esperado: function (v) { var t = v.agua + v.azucar * AZ; return [t * 0.95, t * 1.01]; },
      pasos: ['Pese el azúcar y el agua en báscula. El azúcar no se mide en volumen.', 'Ponga el agua en un cazo y añada el azúcar removiendo.', 'Disuelva a fuego suave, a 50-60 °C, sin que llegue a hervir.', 'Retire en cuanto quede transparente.', 'Enfríe en baño de agua con hielo, embotelle y etiquete.'],
      control: '50-60 °C · 10 minutos · unos 50 °Brix', guarda: 'Nevera, 1 mes. Con un chorrito de vodka llega a 3 meses.',
      menos: 'Está evaporando agua: tape el cazo, baje el fuego y no lo deje hervir. Al enfriar, complete con agua hasta la cifra normal.' },

    { id: 'sirope21', grupo: 0, nombre: 'Sirope 2:1', tanda: 800, sale: 'ml', metodo: 'Siropes 1:1 y 2:1', brix: true,
      roles: [{ c: 'azucar', n: 'Azúcar o panela', u: 'g', base: true, re: /azucar|panela|glucosa/ },
        { c: 'agua', n: 'Agua', u: 'ml', k: 0.5, rg: [0.44, 0.55], liq: true, resto: true, re: /agua/, poco: 'Con menos agua el azúcar cristaliza en la botella.', mucho: 'Con más agua ya no es un 2:1 y aguanta menos.' }],
      esperado: function (v) { var t = v.agua + v.azucar * AZ; return [t * 0.95, t * 1.01]; },
      pasos: ['Pese el azúcar y el agua en báscula.', 'Caliente el agua a fuego suave y vaya echando el azúcar sin dejar de remover.', 'Mantenga por debajo del hervor hasta que no quede ni un grano: el 2:1 no se disuelve en frío.', 'Enfríe en baño de agua con hielo.', 'Embotelle hasta arriba, etiquete y a nevera.'],
      control: '60 °C · 15 minutos · unos 66 °Brix', guarda: 'Nevera, hasta 6 meses. Si cristaliza, temple la botella en agua caliente.',
      menos: 'Está evaporando agua: tape el cazo y no lo deje hervir. Al enfriar, complete con agua hasta la cifra normal.' },

    { id: 'siropeinf', grupo: 0, nombre: 'Sirope infusionado (especia, hoja)', tanda: 500, sale: 'ml', brix: true,
      roles: [{ c: 'azucar', n: 'Azúcar o panela', u: 'g', base: true, re: /azucar|panela/ },
        { c: 'agua', n: 'Agua', u: 'ml', k: 1, rg: [0.9, 1.1], liq: true, re: /agua/, poco: 'Queda más denso que un 1:1.', mucho: 'Queda flojo: aguanta menos.' },
        { c: 'seco', n: 'Especia seca', u: 'g', k: 0.03, alt: 'b', resto: true, re: /cardamomo|canela|clavo|pimienta|nuez|anis|sichuan/ },
        { c: 'fresco', n: 'Hoja o fruta fresca', u: 'g', k: 0.3, alt: 'b', re: /hoja|jengibre|fresa|fruta|pandan|albahaca|menta/ }],
      esperado: function (v) { var t = v.agua + v.azucar * AZ; return [t * 0.85 - v.fresco * 0.5, t * 1.01 + v.fresco * 0.6]; },
      pasos: ['Tueste la especia 2 minutos a fuego bajo y macháquela. La hoja fresca, solo trocearla.', 'Infusione en el agua a 60 °C, tapado: 30 minutos la especia, 10 minutos la hoja.', 'Añada el azúcar y disuelva sin hervir.', 'Cuele fino y después por papel.', 'Enfríe en agua con hielo, embotelle y etiquete.'],
      control: '60 °C tapado · especia 30 min · hoja 10 min', guarda: 'Nevera. Tope, el mes de un sirope 1:1; con hoja o fruta fresca, gástelo antes.',
      menos: 'El sólido retiene líquido: apriete la tela al colar y tape el cazo mientras infusiona.' },

    { id: 'cordial', grupo: 0, nombre: 'Cordial cítrico', tanda: 500, sale: 'ml', metodo: 'Cordiales', brix: true,
      roles: [{ c: 'agua', n: 'Agua', u: 'ml', base: true, liq: true, re: /agua/ },
        { c: 'azucar', n: 'Azúcar', u: 'g', k: 1, rg: [0.9, 1.1], re: /azucar/, poco: 'Quedará más ácido que dulce y durará menos.', mucho: 'Tapará el ácido.' },
        { c: 'citrico', n: 'Ácido cítrico', u: 'g', k: 0.06, rg: [0.05, 0.07], re: /citrico/, poco: 'Le faltará acidez para sustituir al zumo.', mucho: 'Se irá de ácido.' },
        { c: 'malico', n: 'Ácido málico', u: 'g', k: 0.03, rg: [0.02, 0.04], re: /malico/, poco: 'Le faltará acidez larga en boca.', mucho: 'El málico se queda en boca y cansa.' },
        { c: 'piel', n: 'Pieles de lima o limón', u: 'ud', k: 0.016, rg: [0.012, 0.024], re: /piel/, poco: 'Poco aroma: el cordial sabrá a ácido y azúcar.', mucho: 'Puede amargar.' }],
      esperado: function (v) { var t = v.agua + v.azucar * AZ; return [t * 0.92, t * 1.02]; },
      pasos: ['Pele muy fino, sin la parte blanca.', 'Frote las pieles con el azúcar y déjelas 1 hora tapadas: el azúcar saca los aceites.', 'Caliente el agua a 60 °C, viértala encima y disuelva.', 'Cuando baje de 40 °C, añada los ácidos.', 'Repose 30 minutos, cuele por tela y luego por papel. Embotelle y etiquete.'],
      control: 'Agua a 60 °C · ácidos por debajo de 40 °C · 1 h 30 min', guarda: 'Nevera. Tome como tope el mes de un sirope 1:1 y apunte la fecha.',
      menos: 'Lo que falta está en las pieles y el filtro: escurra bien las pieles y humedezca el papel antes de colar.' },

    { id: 'oleo', grupo: 0, nombre: 'Oleo saccharum', tanda: 12, sale: 'ml', metodo: 'Oleo saccharum',
      roles: [{ c: 'piel', n: 'Limones (solo la piel)', u: 'ud', base: true, re: /piel|limon|naranja/ },
        { c: 'azucar', n: 'Azúcar', u: 'g', k: 50, rg: [40, 60], re: /azucar/, poco: 'Falta azúcar para sacar el aceite de la piel.', mucho: 'Sobra azúcar: quedará sin disolver y con menos aroma.' },
        { c: 'agua', n: 'Agua', u: 'ml', k: 37.5, rg: [30, 45], liq: true, re: /agua/, suave: true, poco: 'Quedará muy denso.', mucho: 'Quedará aguado.' }],
      esperado: function (v) { var t = v.agua + v.azucar * AZ; return v.agua ? [t * 0.92, t * 1.02] : null; },
      pasos: ['Lave la fruta y pele solo el color, sin blanco.', 'Mezcle con azúcar extrafino: el grano normal tarda más y deja posos.', 'Envase al vacío y deje de 4 a 6 horas a temperatura ambiente. Sin vacío, tapado y removiendo, hasta 12.', 'Cuando el azúcar esté mojado y amarillo, añada el agua templada y disuelva.', 'Cuele apretando las pieles, embotelle y a nevera.'],
      control: 'Temperatura ambiente · vacío 4-6 h · sin vacío hasta 12 h', guarda: 'Nevera. Morgenthaler lo prepara para una semana.',
      menos: 'Se le queda en las pieles: apriételas al colar y enjuáguelas con parte del agua de la receta.' },

    { id: 'shrub', grupo: 0, nombre: 'Shrub (fruta y vinagre)', tanda: 400, sale: 'ml', metodo: 'Shrub',
      roles: [{ c: 'fruta', n: 'Fruta troceada', u: 'g', base: true, resto: true, re: /fruta/ },
        { c: 'azucar', n: 'Azúcar', u: 'g', k: 1, rg: [0.5, 1.05], re: /azucar/, poco: 'Con menos de la mitad no saca bien el jugo.', mucho: 'Más de 1:1 tapa la fruta.' },
        { c: 'vinagre', n: 'Vinagre de sidra o arroz', u: 'ml', k: 1, rg: [0.5, 1.05], liq: true, re: /vinagre/, poco: 'Con menos de la mitad pierde acidez y conservación.', mucho: 'Más de 1:1 domina el vinagre.' }],
      esperado: function (v) { var t = v.vinagre + v.azucar * AZ; return [t + v.fruta * 0.38, t + v.fruta * 0.63]; },
      pasos: ['Trocee la fruta madura y pésela ya limpia.', 'Mézclela con el azúcar, aplástela y tape.', 'Déjela 24 horas en nevera, removiendo dos veces.', 'Cuele apretando la fruta y disuelva el azúcar que quede en el fondo.', 'Añada el vinagre, remueva, embotelle y espere una semana antes de usarlo: el vinagre se redondea.'],
      control: 'Nevera · 24 h con azúcar · 1 semana embotellado', guarda: 'Nevera, hasta un año. Tírelo si burbujea, se enturbia o tiene moho.',
      menos: 'La fruta guarda jugo: use fruta más madura o congelada, aplástela con el azúcar y apriete al colar.' },

    { id: 'superlima', grupo: 1, nombre: 'Super juice de lima', tanda: 100, sale: 'ml',
      roles: [{ c: 'piel', n: 'Pieles de lima', u: 'g', base: true, re: /piel/ },
        { c: 'citrico', n: 'Ácido cítrico', u: 'g', k: 0.66, rg: [0.44, 0.7], re: /citrico/, poco: 'Quedará menos ácido que la lima.', mucho: 'Quedará más ácido que la lima.' },
        { c: 'malico', n: 'Ácido málico', u: 'g', k: 0.33, rg: [0.07, 0.35], re: /malico/, poco: 'Le faltará el final largo de la lima.', mucho: 'El málico cansa en boca.' },
        { c: 'agua', n: 'Agua', u: 'ml', k: 16.66, rg: [10, 17.5], liq: true, re: /agua/, poco: 'Quedará concentrado: saca menos de lo que podría.', mucho: 'Quedará aguado.' },
        { c: 'zumo', n: 'Zumo de esas limas', u: 'ml', suave: true, liq: true, re: /zumo/ }],
      techo: function (v) { return v.agua + v.zumo; },
      pasos: ['Pele las limas sin blanco y pese las pieles.', 'Mezcle las pieles con los ácidos y déjelas 1 hora tapadas.', 'Exprima esas mismas limas.', 'Añada el zumo y el agua fría y triture 30 segundos.', 'Cuele por tela fina, embotelle y etiquete.'],
      control: '1 h de reposo · batidora 30 s · agua fría', guarda: 'Nevera, 5 días.',
      menos: 'Cuele por tela en vez de papel y escurra bien: casi todo el líquido debe salir.' },

    { id: 'superlimon', grupo: 1, nombre: 'Super juice de limón', tanda: 100, sale: 'ml',
      roles: [{ c: 'piel', n: 'Pieles de limón', u: 'g', base: true, re: /piel/ },
        { c: 'citrico', n: 'Ácido cítrico', u: 'g', k: 1, rg: [0.85, 1.05], re: /citrico/, poco: 'Quedará menos ácido que el limón.', mucho: 'Quedará más ácido que el limón.' },
        { c: 'agua', n: 'Agua', u: 'ml', k: 16.66, rg: [14, 17.5], liq: true, re: /agua/, poco: 'Quedará concentrado.', mucho: 'Quedará aguado.' },
        { c: 'zumo', n: 'Zumo de esos limones', u: 'ml', suave: true, liq: true, re: /zumo/ }],
      techo: function (v) { return v.agua + v.zumo; },
      pasos: ['Pele los limones sin blanco y pese las pieles.', 'Mezcle las pieles con el cítrico y déjelas 1 hora tapadas.', 'Exprima esos mismos limones.', 'Añada el zumo y el agua fría y triture 30 segundos.', 'Cuele por tela fina, embotelle y etiquete.'],
      control: '1 h de reposo · batidora 30 s · agua fría', guarda: 'Nevera, 5 días.',
      menos: 'Cuele por tela en vez de papel y escurra bien.' },

    { id: 'acidular', grupo: 1, nombre: 'Naranja o piña con acidez de lima', tanda: 1000, sale: 'ml', metodo: 'Zumo con acidez ajustada',
      roles: [{ c: 'zumo', n: 'Zumo colado', u: 'ml', base: true, liq: true, resto: true, re: /zumo|pina|naranja/ },
        { c: 'citrico', n: 'Ácido cítrico', u: 'g', k: 0.032, rg: [0.028, 0.036], re: /citrico/, poco: 'No llega a la acidez de la lima: el sour quedará dulce.', mucho: 'Se pasa de la acidez de la lima.' },
        { c: 'malico', n: 'Ácido málico', u: 'g', k: 0.02, rg: [0.016, 0.024], re: /malico/, poco: 'Le falta el final largo de la lima.', mucho: 'El málico se queda en boca.' }],
      esperado: function (v) { return [v.zumo * 0.97, v.zumo * 1.05]; },
      pasos: ['Exprima y cuele fino: la pulpa engaña al medir.', 'Pese los dos ácidos en báscula de 0,1 g.', 'Disuélvalos en el zumo frío, removiendo 1 minuto.', 'Pruébelo al lado de zumo de lima recién hecho.', 'Úselo en la receta en la misma medida que la lima.'],
      control: 'En frío · báscula de 0,1 g · 5 minutos', guarda: 'Nevera y en el día.',
      menos: 'Solo se pierde al colar: mida el zumo ya colado.' },

    { id: 'agar', grupo: 2, nombre: 'Clarificar con agar', tanda: 800, sale: 'ml', metodo: 'Clarificación rápida con agar',
      roles: [{ c: 'zumo', n: 'Zumo o líquido turbio', u: 'g', base: true, liq: true, resto: true, re: /zumo|pure|pulpa/ },
        { c: 'agua', n: 'Agua para hervir el agar', u: 'ml', k: 0.25, rg: [0.18, 0.35], liq: true, re: /^agua(?! de )/, suave: true, poco: 'Con tan poca agua el agar se agarra y no se hidrata.', mucho: 'Más agua de la necesaria: el zumo sale lavado.' },
        { c: 'agar', n: 'Agar-agar', u: 'g', k: function (r) { return 0.002 * (r.zumo + r.agua); }, rg: function (v) { var t = v.zumo + v.agua; return [0.0015 * t, 0.0025 * t]; }, re: /\bagar/,
          poco: 'Con menos de 0,2 % el gel no atrapa la pulpa.', mucho: 'Con 0,2 % del peso total basta.' }],
      esperado: function (v) { var t = v.zumo + v.agua; return [t * 0.68, t * 0.82]; },
      pasos: ['Pese el agar en báscula de 0,1 g: 0,2 % del peso total.', 'Mézclelo en frío con el agua y hierva 2 minutos sin dejar de remover.', 'Fuera del fuego, eche el zumo a temperatura ambiente poco a poco. La mezcla no puede bajar de 35-40 °C o cuajará a grumos.', 'Cuaje sobre agua con hielo, sin moverlo.', 'Rompa el gel con varilla en trozos, no en puré, y cuélguelo en tela fina.', 'Deje gotear sin apretar. Lo turbio del principio vuelve a la tela.'],
      control: 'Hervor 2 min · mezcla por encima de 35-40 °C · cuajar en hielo', guarda: 'Nevera, con fecha. Con cítricos, mejor en el día.',
      menos: 'Rompa el gel con más suavidad, dele más tiempo de goteo y, al final, masajee la tela con las manos: ese resto se vuelve a colar.' },

    { id: 'enzima', grupo: 2, nombre: 'Clarificar con pectinasa', tanda: 1000, sale: 'ml',
      roles: [{ c: 'fruta', n: 'Fruta, verdura o puré', u: 'g', base: true, liq: true, resto: true, re: /pimiento|zapallo|fruta|pure/ },
        { c: 'agua', n: 'Agua', u: 'ml', suave: true, liq: true, re: /agua/ },
        { c: 'enzima', n: 'Pectinasa', u: 'g', k: 0.002, rg: [0.002, 0.055], re: /pectinasa|pectinex/, poco: 'Por debajo de 2 g por kilo no rompe la pectina.', mucho: 'Pasa del 5 % que usa usted en el pimiento: revise la ficha del bote.' }],
      esperado: function (v) { var t = v.fruta + v.agua + v.enzima; return [t * 0.48, t * 0.7]; },
      pasos: ['Trocee y triture la fruta con la pectinasa. Con Pectinex Ultra SP-L líquida bastan 2 g por kilo; con otras, la dosis del bote (en el pimiento usa usted el 5 %).', 'Temple a 45 °C 15 minutos: en frío trabaja mucho más lenta.', 'Enfríe y deje que baje el sólido.', 'Centrifugue o filtre por Superbag y luego por papel de pescado.', 'Embotelle, etiquete y a nevera.'],
      control: '45 °C · 15 minutos · velocidad media', guarda: 'Nevera, con fecha y pocos días.',
      menos: 'Trocee más pequeño, respete los 45 °C y los 15 minutos, y deje gotear más tiempo.' },

    { id: 'milkpunch', grupo: 2, nombre: 'Milk punch', tanda: 800, sale: 'ml', metodo: 'Milk punch clarificado', alergeno: 'Leche',
      roles: [{ c: 'coctel', n: 'Cóctel completo, con su ácido', u: 'ml', base: true, liq: true, resto: true, re: /^$/ },
        { c: 'leche', n: 'Leche entera', u: 'ml', k: 0.25, rg: [0.2, 0.42], liq: true, re: /leche(?! de coco)/, poco: 'Con poca leche no hay cuajada suficiente para filtrar y sale turbio.', mucho: 'Con el 25 % basta si el cóctel lleva ácido. Sin ácido, pruebe antes con 100 ml.' }],
      esperado: function (v) { var t = v.coctel + v.leche; return [t * 0.76, t * 0.88]; },
      pasos: ['Mezcle el cóctel entero en jarra, con el cítrico dentro.', 'Ponga la leche fría en un recipiente ancho.', 'Vierta un tercio del cóctel sobre la leche, removiendo, hasta que corte. Después el resto, suave. Nunca la leche sobre el cóctel.', 'Repose al menos 15 minutos sin tocarlo; mejor una hora en nevera.', 'Cuele por tela o papel sin apretar y devuelva lo primero, turbio, sobre la misma cuajada.', 'Embotelle cuando salga transparente. Etiquete con LECHE.'],
      control: 'En frío · reposo 15 min a 12 h · corta cerca de pH 4,6', guarda: 'Nevera, cerrado y con fecha. Si se enturbia, vuelva a filtrar.',
      menos: 'No apriete la cuajada: dele más tiempo de goteo, en nevera y toda la noche si puede.' },

    { id: 'fatwash', grupo: 3, nombre: 'Fat wash (grasa)', tanda: 700, sale: 'ml', metodo: 'Fat washing',
      roles: [{ c: 'destilado', n: 'Destilado', u: 'ml', base: true, liq: true, resto: true, re: /^$/ },
        { c: 'grasa', n: 'Grasa fundida o aceite', u: 'ml', k: 0.085, rg: [0.03, 0.13], liq: true, re: /grasa|aceite|mantequilla|panceta|bacon|tocino/, poco: 'Por debajo del 3 % casi no se nota.', mucho: 'Más grasa no da más sabor: solo se bebe destilado.' }],
      esperado: function (v) { return [v.destilado * 0.9, v.destilado * 0.98]; },
      pasos: ['Funda la grasa. La mantequilla, tostada hasta color avellana.', 'Viértala templada en el destilado y agite. Grasas fuertes como panceta o cacahuete, menos cantidad; suaves como el coco, más.', 'Deje 4 horas a temperatura ambiente, agitando cada hora.', 'Congele 12 horas de pie, sin moverlo.', 'Perfore la capa y vierta el líquido; cuele en frío por papel hasta que no quede ni una gota de grasa.'],
      control: 'Ambiente 4 h · congelador 12 h · colar en frío', guarda: 'Nevera, con su alérgeno en la etiqueta si la grasa es láctea o de frutos secos.',
      menos: 'Se le queda en la grasa y en el papel: congele hasta que la capa esté dura y humedezca el filtro con el mismo destilado.' },

    { id: 'infusion', grupo: 3, nombre: 'Infusión en frío', tanda: 700, sale: 'ml',
      roles: [{ c: 'destilado', n: 'Destilado', u: 'ml', base: true, liq: true, resto: true, re: /^$/ },
        { c: 'solido', n: 'Fruta o cereal tostado', u: 'g', k: 0.2, rg: [0.15, 0.3], re: /frambuesa|fruta|cebada|fresa|pina|cafe|coco|platano/, poco: 'Se quedará corto de sabor.', mucho: 'Absorbe destilado sin dar mucho más sabor.' }],
      pasos: ['Trocee sin hacer puré: el polvo enturbia y amarga.', 'Cubra con el destilado en un bote hermético lleno hasta arriba.', 'Déjelo entre 8 y 18 °C, sin luz, de 2 a 48 horas.', 'Pruebe a las 2, 12, 24 y 48 horas. Cuele en cuanto sepa bien: después saca amargor.', 'Cuele por tela y por papel, embotelle y etiquete.'],
      control: '8-18 °C · 2 a 48 h · probar a menudo', guarda: 'Con fruta, nevera. Con cereal o especia, fresco y sin luz.' },

    { id: 'sousvide', grupo: 3, nombre: 'Infusión al sous-vide', tanda: 700, sale: 'ml', metodo: 'Infusión al sous-vide',
      roles: [{ c: 'destilado', n: 'Destilado', u: 'ml', base: true, liq: true, resto: true, re: /^$/ },
        { c: 'solido', n: 'Fruta o botánico troceado', u: 'g', k: 0.2, rg: [0.15, 0.3], re: /fruta|vainilla|fresa|pina|coco/, poco: 'Se quedará corto de sabor.', mucho: 'Absorbe destilado sin dar mucho más sabor.' }],
      pasos: ['Programe el baño a 55 °C.', 'Meta destilado y sólidos en bolsa apta para cocción, sin aire.', 'Sumerja 2 horas; la fruta delicada, 1 hora.', 'Enfríe la bolsa en agua con hielo antes de abrirla: si no, se escapan alcohol y aroma.', 'Cuele por tela y por papel, embotelle y etiquete.'],
      control: '55 °C · 1 a 2 h · enfriar cerrado', guarda: 'Con fruta, nevera. Con especia, fresco y sin luz.' },

    { id: 'n2o', grupo: 3, nombre: 'Infusión rápida con sifón (N₂O)', tanda: 800, sale: 'ml', metodo: 'Infusión rápida con N2O (sifón)',
      roles: [{ c: 'destilado', n: 'Destilado', u: 'ml', base: true, liq: true, resto: true, re: /^$/ },
        { c: 'solido', n: 'Hierba, especia o cacao', u: 'g', k: 0.075, rg: [0.05, 0.11], re: /solidos|cacao|hierba|especia|jalapeno/, poco: 'Se quedará corto: la infusión dura un minuto.', mucho: 'No entra el gas en todo el sólido y cuesta colar.' },
        { c: 'cargas', n: 'Cargas de N₂O', u: 'carga', k: function (r) { return 2 * Math.ceil(r.destilado / 400 - 1e-9); }, rg: function (v) { var t = Math.ceil(v.destilado / 400 - 1e-9); return [2 * t, 2 * t]; }, suave: true, re: /carga/, poco: 'Son 2 cargas por tanda de 400 ml.', mucho: 'Nunca más de 2 cargas en un sifón de 1 L.' }],
      ademas: function (r) { var t = Math.ceil(r.destilado / 400 - 1e-9); return ['Tandas en sifón de 1 L', t + (t === 1 ? ' tanda' : ' tandas') + ' de 400 ml como mucho']; },
      pasos: ['Destilado a temperatura ambiente: frío no burbujea igual.', 'Ponga 400 ml y los sólidos troceados en el sifón de 1 L y cierre.', 'Una carga, agite; segunda carga, agite 30 segundos.', 'Espere 1 minuto y suelte todo el gas de golpe, en vertical y con un paño en la boquilla.', 'Abra cuando no salga gas, espere 1 minuto y cuele fino y por papel.'],
      control: 'Ambiente · 2 cargas · 1 minuto', guarda: 'Fresco y sin luz. Con hierba fresca, nevera.' },

    { id: 'tintura', grupo: 3, nombre: 'Tintura o bitter', tanda: 100, sale: 'ml', metodo: 'Tinturas y bitters',
      roles: [{ c: 'alcohol', n: 'Alcohol de 40 a 70 % vol', u: 'ml', base: true, liq: true, re: /alcohol|vodka|ron|ginebra/ },
        { c: 'seco', n: 'Botánico seco', u: 'g', k: 0.2, rg: [0.15, 0.25], alt: 'b', resto: true, re: /seco|semilla|especia/, poco: 'Más flojo que 1:5: necesitará más gotas.', mucho: 'Absorbe mucho alcohol: perderá volumen.' },
        { c: 'fresco', n: 'Botánico fresco', u: 'g', k: 0.5, rg: [0.4, 0.6], alt: 'b', re: /fresc|piel|chile/, poco: 'Más flojo que 1:2.', mucho: 'El agua de la planta baja el grado.' }],
      pasos: ['Pese y machaque el botánico; tueste en seco las especias si las quiere más profundas.', 'Cúbralo con el alcohol en frasco cerrado: 1 parte de seco por 5 de alcohol, o 1 de fresco por 2.', 'Agite cada día y pruebe unas gotas en agua.', 'Cuele en cuanto esté: horas en chile o especia fuerte, semanas en raíces.', 'Filtre por papel, pase a cuentagotas y etiquete.'],
      control: 'Ambiente y sin luz · probar cada día', guarda: 'Cuentagotas cerrado y sin luz, con fecha.' },

    { id: 'espuma', grupo: 4, nombre: 'Espuma con sifón', tanda: 650, sale: 'ml', metodo: 'Espuma con sifón', alergeno: 'Huevo',
      roles: [{ c: 'liquido', n: 'Líquido (zumo, sirope, agua…)', u: 'ml', base: true, liq: true, resto: true, re: /^$/ },
        { c: 'clara', n: 'Clara pasteurizada', u: 'ml', k: 0.15, rg: [0.12, 0.2], liq: true, alt: 'b', re: /clara|huevo/, poco: 'Con poca clara la espuma se cae.', mucho: 'Sabrá a huevo.' },
        { c: 'albumina', n: 'O albúmina en polvo', u: 'g', k: 0.0027, rg: [0.002, 0.008], alt: 'b', re: /albumina/, poco: 'Con poca albúmina la espuma se cae.', mucho: 'Con 2 o 3 g por litro basta.' },
        { c: 'proespuma', n: 'O Pro Espuma Frío', u: 'g', k: 0.03, rg: [0.02, 0.05], alt: 'b', re: /pro ?espuma/, poco: 'La espuma se caerá.', mucho: 'Quedará pastosa.' },
        { c: 'cargas', n: 'Cargas de N₂O', u: 'carga', k: function (r) { return Math.min(2, Math.max(1, Math.ceil((r.liquido + r.clara) / 500 - 1e-9))); }, rg: function (v) { var c = Math.min(2, Math.max(1, Math.ceil((v.liquido + v.clara) / 500 - 1e-9))); return [c, Math.max(c, 1)]; }, suave: true, re: /carga/, poco: 'Hace falta una carga por cada medio litro.', mucho: 'Con una carga por medio litro basta. Nunca más de 2.' }],
      techo: function (v) { return v.liquido + v.clara; },
      ademas: function (r) { var t = r.liquido + r.clara; return ['Sifón', t <= 500 ? '0,5 L' : t <= 1000 ? '1 L' : Math.ceil(t / 1000) + ' sifones de 1 L, con 2 cargas cada uno']; },
      pasos: ['Mezcle todo en frío sin meter aire.', 'Cuele dos veces por malla fina: un grumo atasca la boquilla.', 'Llene el sifón, cierre y meta las cargas. Agite 10-15 segundos.', 'Nevera tumbado, 40 minutos como poco; mejor 4 horas.', 'Agite suave, sirva boca abajo y tire la primera descarga.'],
      control: 'Muy frío · 40 min a 4 h · 1 carga por medio litro', guarda: 'Nevera, dentro del sifón, para el servicio del día.' },

    { id: 'aire', grupo: 4, nombre: 'Aire de lecitina', tanda: 300, sale: 'ml', alergeno: 'Soja',
      roles: [{ c: 'liquido', n: 'Líquido', u: 'ml', base: true, liq: true, resto: true, re: /^$/ },
        { c: 'lecitina', n: 'Lecitina de soja en polvo', u: 'g', k: 0.006, rg: [0.0025, 0.01], re: /lecitina/, poco: 'No sujetará la burbuja.', mucho: 'Pasado el 1 % el aire se cae y sabe a lecitina.' }],
      pasos: ['Líquido con sabor fuerte: el aire es casi todo aire.', 'Disuelva la lecitina con la batidora de mano.', 'Use un recipiente ancho y tenga la cuchilla a medias, justo en la superficie.', 'Bata hasta que suba, espere 1 minuto a que escurra y recoja solo lo de arriba.', 'Póngalo en la copa en el último momento.'],
      control: '0,6 % del peso · batidora en la superficie', guarda: 'El líquido, nevera. El aire se hace al momento. Con mucho alcohol aguanta mejor el éster de sacarosa.' },

    { id: 'gel', grupo: 4, nombre: 'Gel fluido (gotas, biberón)', tanda: 200, sale: 'ml',
      roles: [{ c: 'liquido', n: 'Líquido', u: 'ml', base: true, liq: true, resto: true, re: /^$/ },
        { c: 'agar', n: 'Agar-agar', u: 'g', k: 0.01, rg: [0.006, 0.0125], re: /\bagar/, poco: 'Quedará salsa, no gel.', mucho: 'Pasado el 1,2 % queda duro y granulado al triturar.' }],
      pasos: ['Bata el agar en el líquido frío para que no haga grumos.', 'Hierva 1-2 minutos removiendo. Si es muy ácido, hierva el agar en agua y añada el ácido fuera del fuego.', 'Cuaje en nevera hasta que esté firme.', 'Triture hasta que quede liso y brillante.', 'Si está duro, aligere con un poco de líquido. Cuele y llene el biberón.'],
      control: '1 % · hervor 1-2 min · triturar en frío', guarda: 'Nevera, en biberón. Suelta agua con los días: vuelva a triturar.' },

    { id: 'esferas', grupo: 4, nombre: 'Esferas (esferificación inversa)', tanda: 400, sale: 'g',
      roles: [{ c: 'liquido', n: 'Líquido con sabor', u: 'g', base: true, liq: true, resto: true, re: /^$/ },
        { c: 'calcio', n: 'Gluconolactato de calcio', u: 'g', k: 0.015, rg: [0.01, 0.025], re: /gluconolact|calcio|lactato/, poco: 'La piel no se cerrará.', mucho: 'Con un 1-2 % suele bastar. Pruebe con 100 g antes de bajarlo.' },
        { c: 'xantana', n: 'Xantana', u: 'g', k: 0.003, rg: [0.001, 0.0055], re: /xantana/, suave: true, poco: 'Muy líquido: la gota se deshace en el baño.', mucho: 'Demasiado denso: la esfera sale pastosa.' },
        { c: 'agua', n: 'Agua del baño', u: 'g', k: 2.5, liq: true, re: /agua|bano/, suave: true },
        { c: 'alginato', n: 'Alginato del baño', u: 'g', k: function (r) { return 0.005 * r.agua; }, rg: function (v) { return v.agua ? [0.0048 * v.agua, 0.0072 * v.agua] : null; }, re: /alginato/, suave: true, poco: 'Menos de 0,5 % no forma piel.', mucho: 'Más de 0,7 % deja la piel gruesa.' }],
      pasos: ['Triture el alginato en agua mineral muy baja en calcio o destilada y deje el baño 1 hora: tiene que quedar sin burbujas.', 'Mezcle el líquido con el calcio y, al final, la xantana. Repose 30 minutos en nevera.', 'Deje caer el líquido en el baño sin que las esferas se toquen.', 'Espere 2 minutos: más tiempo, piel más gruesa.', 'Enjuague en agua limpia y guarde en su propio líquido.'],
      control: 'Baño al 0,5 % · 2 minutos · reposo 1 h', guarda: 'En su propio líquido y en nevera; mejor en las 6 horas siguientes.' },

    { id: 'citrico', grupo: 5, nombre: 'Cítricos deshidratados', tanda: 500, sale: 'g',
      roles: [{ c: 'fruta', n: 'Rodajas en crudo', u: 'g', base: true, liq: true, resto: true, re: /^$/ }],
      pasos: ['Lave y corte a 3 mm, todas iguales: si no, unas se queman y otras quedan blandas.', 'Seque cada rodaja con papel y póngalas sin que se toquen.', 'Deshidratador a 52 °C, de 8 a 10 horas. En horno, a 77 °C con la puerta entornada, de 3 a 5 horas.', 'La lima, a 35 °C para que siga verde. Si pasa de 57 °C, se pone marrón.', 'Están cuando se parten al doblarlas. Enfríelas antes de cerrar el bote.'],
      control: '3 mm · 52 °C · 8 a 10 h', guarda: 'Bote hermético con sobre antihumedad, en seco: hasta 18 meses.' },

    { id: 'polvo', grupo: 5, nombre: 'Polvo de fruta', tanda: 500, sale: 'g',
      roles: [{ c: 'fruta', n: 'Pulpa o fruta', u: 'g', base: true, liq: true, resto: true, re: /^$/ }],
      pasos: ['Triture la fruta y extiéndala fina sobre papel de horno o lámina de silicona.', 'Deshidrate a 50-60 °C de 12 a 24 horas, hasta que cruja.', 'Enfríe del todo: caliente se apelmaza.', 'Triture hasta que quede fino y tamice.', 'Guarde enseguida: coge humedad en minutos.'],
      control: '50-60 °C · 12 a 24 h · triturar en frío', guarda: 'Bote hermético con sobre antihumedad, en seco.' },

    { id: 'encaje', grupo: 5, nombre: 'Encaje comestible', tanda: 30, sale: 'g', metodo: 'Encaje comestible flexible', alergeno: 'Huevo',
      roles: [{ c: 'agua', n: 'Agua recién hervida', u: 'g', base: true, liq: true, re: /agua/ },
        { c: 'tylose', n: 'Tylose (CMC)', u: 'g', k: 0.0667, rg: [0.055, 0.08], re: /tylose|cmc/, poco: 'Se romperá al doblarlo.', mucho: 'Quedará gomoso.' },
        { c: 'maicena', n: 'Maicena', u: 'g', k: 0.267, rg: [0.2, 0.33], re: /maicena/, poco: 'Quedará pegajoso.', mucho: 'Quedará quebradizo.' },
        { c: 'merengue', n: 'Merengue en polvo', u: 'g', k: 0.267, rg: [0.2, 0.33], re: /merengue/, poco: 'No secará bien.', mucho: 'Quedará duro.' },
        { c: 'glucosa', n: 'Glucosa líquida', u: 'g', k: 0.1, rg: [0.07, 0.14], re: /glucosa/, poco: 'Le faltará flexibilidad.', mucho: 'No secará.' }],
      pasos: ['Molde limpio, seco y sin grasa.', 'Bata la tylose con el agua hirviendo 60 segundos, hasta un gel liso.', 'Mezcle aparte la maicena y el merengue, añádalos y bata con la glucosa y el color 2 minutos.', 'Repose tapado 10-15 minutos para que suban las burbujas.', 'Rellene el molde y raspe con la espátula a 45° hasta dejar la silicona limpia.', 'Seque a 75 °C de 12 a 15 minutos, o al aire de 6 a 8 horas. Está listo si queda mate y se dobla sin crujir.'],
      control: 'Reposo 10-15 min · horno 75 °C, 12 a 15 min', guarda: 'Táper hermético con sílice, nunca en nevera: de 2 a 4 semanas.' },

    { id: 'prebatch', grupo: 6, nombre: 'Prebatch removido, listo para servir', tanda: 635, sale: 'ml', metodo: 'Prebatch y dilución',
      roles: [{ c: 'coctel', n: 'Cóctel sin diluir (todo junto)', u: 'ml', base: true, liq: true, resto: true, re: /^$/ },
        { c: 'agua', n: 'Agua de dilución', u: 'ml', k: 0.225, rg: [0.2, 0.25], liq: true, re: /^agua/, poco: 'Saldrá fuerte: esa agua es la que pondría el hielo.', mucho: 'Saldrá aguado.' }],
      esperado: function (v) { var t = v.coctel + v.agua; return [t * 0.98, t * 1.01]; },
      pasos: ['Pese un cóctel antes y después de removerlo como siempre: la diferencia es su agua exacta. Si no la mide, parta del 22 %.', 'Multiplique la receta de una copa y sume el agua.', 'Mezcle sin meter aire y embotelle hasta arriba.', 'Enfríe en nevera, o en congelador si el grado es alto.', 'Etiquete con fecha, alérgenos y medida por copa.'],
      control: 'Agua del 20 al 25 % · servir muy frío', guarda: 'Nevera si lleva vermut u otro vino. Con cítrico, en el día; mejor añádalo al servir.',
      menos: 'Se está quedando en jarras y embudo: escúrralos o mezcle dentro de la propia botella.' },

    { id: 'carbonatar', grupo: 6, nombre: 'Carbonatar un cóctel', tanda: 750, sale: 'ml', metodo: 'Carbonatación',
      roles: [{ c: 'mezcla', n: 'Mezcla ya diluida', u: 'ml', base: true, liq: true, resto: true, re: /^$/ }],
      ademas: function (r) { return ['Botella PET mínima', Math.ceil(r.mezcla / 0.75 / 10) * 10 + ' ml: llena solo a tres cuartos']; },
      esperado: function (v) { return [v.mezcla * 0.96, v.mezcla * 1.01]; },
      pasos: ['Clarifique y cuele: cada partícula hace que se escape el gas.', 'Enfríe casi a 0 °C: el gas solo entra bien en frío.', 'Llene la botella a tres cuartos, apriete para sacar el aire y cierre.', 'Conecte el CO₂ a 3 bares y agite 15-20 segundos con la presión puesta.', 'Suelte el gas despacio y repita una vez: la segunda carga entra mejor.', 'Nevera 1 hora y abra despacio.'],
      control: '0 °C · 3 bares · agua sola, 4 bares', guarda: 'Nevera, cerrado y con presión. Gástelo en el servicio.',
      menos: 'Está espumando al abrir: más frío, mejor colado y abra más despacio.' },

    { id: 'salina', grupo: 6, nombre: 'Solución salina', tanda: 80, sale: 'ml', metodo: 'Solución salina',
      roles: [{ c: 'agua', n: 'Agua', u: 'g', base: true, liq: true, re: /agua/ },
        { c: 'sal', n: 'Sal sin antiapelmazante', u: 'g', k: 0.25, rg: [0.23, 0.27], re: /sal/, poco: 'Por debajo del 20 %: harán falta más gotas.', mucho: 'Por encima del 20 %: una gota de más se nota.' }],
      pasos: ['Pese la sal y el agua.', 'Disuelva removiendo hasta que quede transparente.', 'Pase a cuentagotas limpio.', 'Etiquete «Salina 20 %» con la fecha.', 'Empiece con 2 gotas por copa.'],
      control: '20 % de sal · en frío', guarda: 'Cuentagotas cerrado.' },

    { id: 'hielo', grupo: 6, nombre: 'Hielo transparente', tanda: 5000, sale: 'g', metodo: 'Hielo transparente',
      roles: [{ c: 'agua', n: 'Agua', u: 'g', base: true, liq: true, resto: true, re: /agua/ }],
      esperado: function (v) { return [v.agua * 0.6, v.agua * 0.78]; },
      pasos: ['Ponga una nevera portátil sin tapa dentro del congelador.', 'Llénela dejando 3 cm libres.', 'Sáquela cuando estén helados tres cuartos: lo turbio se queda abajo, en el agua.', 'Desmolde, espere unos minutos a que pierda el escarchado y corte.', 'Marque con cuchillo de sierra y golpee suave.'],
      control: 'Congelar de arriba abajo · parar a los tres cuartos', guarda: 'Congelador, en bolsa cerrada.',
      menos: 'Lo está sacando pronto o cortando de más: espere a los tres cuartos.' },

    { id: 'otra', grupo: 7, nombre: 'Otra producción', libre: true, sale: 'ml', roles: [],
      pasos: [], control: '', guarda: '' }
  ];

  var porId = {};
  TIPOS.forEach(function (t) { porId[t.id] = t; });

  function normal(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
  function base(tipo) { return tipo.roles.filter(function (r) { return r.base; })[0]; }
  function vacio(tipo) { var v = {}; tipo.roles.forEach(function (r) { v[r.c] = 0; }); return v; }

  function redondo(n, unidad) {
    if (unidad === 'ud' || unidad === 'carga') return Math.max(1, Math.round(n));
    if (n < 1) return Math.round(n * 100) / 100;
    if (n < 100) return Math.round(n * 10) / 10;
    return Math.round(n);
  }

  /** Papeles que cuentan: de cada grupo de alternativas, la rellenada; si no hay ninguna, la primera. */
  function activos(tipo, v) {
    var vistos = {};
    return tipo.roles.filter(function (r) {
      if (!r.alt) return true;
      var grupo = tipo.roles.filter(function (x) { return x.alt === r.alt; });
      if (grupo.some(function (x) { return v[x.c] > 0; })) return v[r.c] > 0;
      if (vistos[r.alt]) return false;
      vistos[r.alt] = true;
      return true;
    });
  }

  /** Cantidades recomendadas para una cifra de la base. Lo que usted pone y está bien se respeta; lo demás va a la referencia. */
  function receta(tipo, v, cifra, estados) {
    var b = base(tipo), r = vacio(tipo), hay = v[b.c] > 0;
    r[b.c] = cifra;
    activos(tipo, v).forEach(function (x) {
      if (x.base) return;
      var e = (estados || {})[x.c];
      if (hay && v[x.c] > 0 && e !== 'poco' && e !== 'mucho' && x.u !== 'carga') r[x.c] = v[x.c] * cifra / v[b.c];
      else if (typeof x.k === 'function') r[x.c] = x.k(r);
      else if (x.k) r[x.c] = cifra * x.k;
    });
    return r;
  }

  function entra(tipo, v, extras) {
    var t = 0;
    tipo.roles.forEach(function (r) {
      if ((r.u === 'ml' || r.u === 'g') && !(tipo.id === 'esferas' && (r.c === 'agua' || r.c === 'alginato'))) t += v[r.c] || 0;
    });
    (extras || []).forEach(function (e) { if (e.unidad === 'ml' || e.unidad === 'g') t += e.cantidad || 0; });
    return t;
  }

  /** d: {valores, extras:[{nombre,cantidad,unidad}], rinde, quiero} -> informe completo. */
  function analizar(id, d) {
    var tipo = porId[id];
    if (!tipo) return null;
    var v = vacio(tipo), extras = (d.extras || []).filter(function (e) { return e.cantidad > 0; });
    tipo.roles.forEach(function (r) { v[r.c] = Number(d.valores && d.valores[r.c]) || 0; });
    var salida = Number(d.rinde) || 0, quiero = Number(d.quiero) || 0;
    var total = entra(tipo, v, extras), res = { tipo: tipo, lineas: [], extras: [], total: total, propio: false, avisos: [] };

    if (tipo.libre) {
      res.propio = extras.length > 0;
      if (salida && total) { res.rendimiento = salida / total * 100; res.juicio = 'medido'; }
      var f = quiero && salida ? quiero / salida : 1;
      res.falta = quiero > 0 && !salida;
      res.factor = f;
      res.extras = extras.map(function (e) { return { nombre: e.nombre, unidad: e.unidad, suyo: e.cantidad, rec: redondo(e.cantidad * f, e.unidad) }; });
      res.estima = quiero && salida ? quiero : salida || null;
      return res;
    }

    var b = base(tipo), papeles = activos(tipo, v);
    res.propio = tipo.roles.some(function (r) { return v[r.c] > 0; });
    var conBase = v[b.c] > 0;

    // ¿Están bien sus proporciones?
    var bien = conBase;
    papeles.forEach(function (r) {
      if (r.base || !conBase) return;
      var rango = typeof r.rg === 'function' ? r.rg(v) : r.rg ? [r.rg[0] * v[b.c], r.rg[1] * v[b.c]] : null;
      if (!v[r.c]) { if (r.k && !r.suave) { bien = false; r_(r, 'falta'); } return; }
      if (!rango) return;
      if (v[r.c] < rango[0] * 0.999) { bien = false; r_(r, 'poco'); } else if (v[r.c] > rango[1] * 1.001) { bien = false; r_(r, 'mucho'); } else r_(r, 'bien');
    });
    function r_(r, e) { (res.estados = res.estados || {})[r.c] = e; }
    res.bien = bien;

    // Rendimiento: solo se juzga con una referencia y sin ingredientes añadidos que la muevan.
    var limpio = !extras.some(function (e) { return e.unidad === 'ml' || e.unidad === 'g'; });
    var margen = conBase && tipo.esperado && limpio ? tipo.esperado(v) : null;
    if (margen) res.normal = margen;
    if (salida && total) {
      res.rendimiento = salida / total * 100;
      if (!conBase || !margen) {
        res.juicio = conBase && tipo.techo && limpio && salida > tipo.techo(v) * 1.06 ? 'imposible' : 'medido';
      } else res.juicio = salida < margen[0] * 0.95 ? 'bajo' : salida > margen[1] * 1.03 ? 'alto' : 'bien';
      if (res.juicio === 'bajo') res.pierde = margen[0] - salida;
    }

    // Tamaño de la recomendación: lo que quiere, lo que tiene o la tanda de ejemplo.
    var uno = receta(tipo, v, conBase ? v[b.c] : tipo.tanda, res.estados), cifra = conBase ? v[b.c] : tipo.tanda;
    var sale = tipo.esperado && tipo.esperado(uno), dan = sale ? (sale[0] + sale[1]) / 2 : tipo.techo ? tipo.techo(uno) : null;
    if (bien && salida && (res.juicio === 'bien' || res.juicio === 'medido')) { dan = salida; res.suMedida = true; }
    else if (dan === null && conBase && salida) { dan = salida; res.suMedida = true; }
    if (dan === null && (tipo.id === 'infusion' || tipo.id === 'sousvide' || tipo.id === 'n2o' || tipo.id === 'tintura')) { dan = cifra; res.aprox = true; }
    if (dan === null && (tipo.id === 'aire' || tipo.id === 'gel' || tipo.id === 'salina')) { dan = entra(tipo, uno); res.aprox = true; }
    var factor = 1;
    if (quiero) { if (dan) factor = quiero / dan; else res.falta = true; }
    var rec = receta(tipo, v, cifra * factor, res.estados);
    res.factor = factor;
    res.ejemplo = !conBase && !quiero;
    res.estima = dan ? dan * factor : null;

    papeles.forEach(function (r) {
      if (!r.base && !r.k && !v[r.c]) return;
      var e = (res.estados || {})[r.c] || '';
      res.lineas.push({ clave: r.c, nombre: r.n, unidad: r.u, suyo: v[r.c] || null, rec: redondo(rec[r.c], r.u), estado: r.base ? '' : e,
        motivo: e === 'poco' ? r.poco : e === 'mucho' ? r.mucho : e === 'falta' ? 'No lo ha puesto y hace falta.' : '' });
    });
    var escala = conBase ? factor : 1;
    res.extras = extras.map(function (e) { return { nombre: e.nombre, unidad: e.unidad, suyo: e.cantidad, rec: redondo(e.cantidad * escala, e.unidad) }; });
    if (tipo.ademas) res.ademas = tipo.ademas(rec);
    if (tipo.brix) {
      res.brixRec = rec.azucar / (rec.azucar + rec.agua) * 100;
      if (v.azucar && v.agua && limpio) res.brix = v.azucar / (v.azucar + v.agua) * 100;
    }
    return res;
  }

  /** Qué tipo es una producción del libro y dónde va cada línea. `leer` es parsearLinea de calculo.js. */
  function reconocer(r, leer) {
    var nombre = normal(r.nombre), ing = normal(String(r.ingredientes || '').replace(/\n/g, ' | ')), pasos = normal(r.pasos), id = 'otra';
    var tiene = function (re) { return re.test(ing); };
    if (/prebatch|premix/.test(nombre) && tiene(/\bagar/) || /esfer/.test(nombre) && !tiene(/gluconolact|calcio|calcic/)) id = 'otra';
    else if (/prebatch|premix|^base /.test(nombre) && !tiene(/\bagar|leche/)) id = tiene(/(^|\| )[\d.,]+ (ml|l) agua( mineral| potable)?( \||$| \()/) && !/carbonat/.test(pasos) ? 'prebatch' : 'otra';
    else if (/super ?juice/.test(nombre)) id = /limon/.test(nombre) ? 'superlimon' : 'superlima';
    else if (/espuma/.test(nombre)) id = 'espuma';
    else if (/esfer/.test(nombre)) id = 'esferas';
    else if (tiene(/lecitina/)) id = 'aire';
    else if (tiene(/pectinasa|pectinex/)) id = 'enzima';
    else if (tiene(/\bagar/)) id = /tritur[^.]*(gel|liso)|biberon/.test(pasos) ? 'gel' : 'agar';
    else if (/milk ?(punch|wash)|lavado con leche/.test(nombre + ' ' + (tiene(/leche/) ? pasos : ''))) id = tiene(/yog/) ? 'otra' : 'milkpunch';
    else if (/tintura|bitter/.test(nombre)) id = 'tintura';
    else if (/oleo/.test(nombre)) id = 'oleo';
    else if (/shrub/.test(nombre)) id = 'shrub';
    else if (/cordial/.test(nombre) && tiene(/citrico/)) id = 'cordial';
    else if (/salina/.test(nombre)) id = 'salina';
    else if (/polvo de/.test(nombre)) id = 'polvo';
    else if (/deshidrat/.test(nombre)) id = 'citrico';
    else if (/aceite de oliva|mantequilla|fat|panceta|bacon/.test(nombre) && tiene(/aceite|mantequilla|grasa|panceta|bacon/)) id = 'fatwash';
    else if (/macerad|infusion/.test(nombre)) id = 'infusion';
    else if (/sirope|jarabe|t\.p\.t/.test(nombre) && tiene(/azucar|panela/)) {
      id = tiene(/hoja|cardamomo|canela|jengibre|coco|especia/) ? 'siropeinf' : 'sirope11';
    }
    var tipo = porId[id], v = {}, extras = [];
    String(r.ingredientes || '').split('\n').map(leer).forEach(function (l) {
      if (!l || l.encabezado || l.cantidad === null || !(l.cantidad > 0)) return;
      var n = normal(l.nombre).replace(/sin azucar\w*( anadid\w+)?/, '');
      function cabe(p) { return p.u === l.unidad || (p.liq && (l.unidad === 'ml' || l.unidad === 'g')); }
      var p = tipo.roles.filter(function (x) { return x.re && !/\^\$/.test(x.re.source) && x.re.test(n) && cabe(x); })[0];
      if (id === 'milkpunch' && /^agua/.test(n) && tiene(/leche[^|]* en polvo|leche en polvo/)) p = tipo.roles[1];
      if (!p) p = tipo.roles.filter(function (x) { return x.resto && cabe(x) && !(tipo.brix && x.c === 'agua'); })[0];
      if (p) v[p.c] = Math.round(((v[p.c] || 0) + l.cantidad) * 100) / 100;
      else extras.push({ nombre: l.nombre, cantidad: l.cantidad, unidad: l.unidad });
    });
    if (id === 'sirope11' && v.azucar && v.agua && v.agua / v.azucar < 0.75) id = 'sirope21';
    return { id: id, valores: v, extras: extras, rinde: Number(r.rinde) > 0 ? Number(r.rinde) : null, unidad: r.rinde_unidad || '' };
  }

  var api = { GRUPOS: GRUPOS, TIPOS: TIPOS, porId: porId, analizar: analizar, reconocer: reconocer, redondo: redondo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.produccion = api;
})(typeof window !== 'undefined' ? window : this);
