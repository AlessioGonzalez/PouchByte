/* Colecciones de Kibi. Los identificadores y requisitos forman parte del progreso guardado.
   Cada dibujo usa el mismo lienzo de 80 × 80 que kibi.js. */
(function (g) {
  'use strict';
  const K = g.NibbleKibi, slots = ['head', 'face', 'neck', 'body', 'sign'];
  const labels = K.collectionLabels = { es: {}, en: {}, fr: {}, it: {} };
  const names = (key, text) => text.split('|').forEach((value, i) => { labels[Object.keys(labels)[i]][key] = value; });
  const register = (id, slot, req, title, draw, back = false) => {
    K.OUTFITS.push([id, slot, req]);
    names('outfit.' + id, title);
    if (back) K.BACK.add(id);
    // Solo materializamos los dibujos que se ven, una vez por sesión.
    let art;
    Object.defineProperty(K.KIT, id, { enumerable: true, get: () => (art ||= draw()) });
  };

  const palettes = {
    tide: '439DD2 204572 98F1E3', rose: 'F27C99 8D3755 FFE3AE', citrus: 'F9B639 984520 FFF1B5',
    mint: '58C8AC 18555A D0FA92', dusk: '8671CF 392F72 FFCE77', ink: '394266 202342 7CF2DD',
    moss: '92BA56 3D572C F9E29A', cocoa: 'B66E49 572E2E FFD096', ice: 'A0DEFC 34558D FFFFFF',
    berry: 'B8559A 682659 FFBBC4', coal: '50526C 242437 FF9B73', pop: 'EC535A 882B42 FFE87A',
    sky: '6C8CE7 303D82 C5EBFF', cream: 'FFE0AF 90472E FA9389', jade: '229E87 144E53 F3DD77',
    plum: '684396 372456 F99EE1', sand: 'E8A24E 794429 A7F0F7', lilac: 'B99CED 594282 FFE2F7',
  };
  const colors = key => palettes[key].split(' ').map(c => '#' + c);
  const path = (d, fill, stroke = 'none', width = 1.4) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const dot = (x, y, r, f, s = 'none') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="1.3"/>`;
  const box = (x, y, w, h, r, f, s) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" stroke="${s}" stroke-width="1.4"/>`;
  const pair = art => art + `<g transform="translate(80 0) scale(-1 1)">${art}</g>`;
  const white = '#FFFAEB';
  // Los bordados se trazan sobre una cuadrícula local de 16 × 16.
  function piece(slot, cut, palette, motif, secret = false) {
    const [f, s, a] = colors(palette);
    const seam = (d, c = s, w = 1.4) => path(d, 'none', c, w);
    const patch = (x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale}) translate(-8 -8)">${path(motif, a, s, 1.6)}</g>`;
    const gem = (x, y, r) => dot(x, y, r, f, s) + patch(x, y, r / 9);
    const gleam = seam('M32 13q4-3 10-3', white, 1.8);
    const eye = `<g opacity=".23">${dot(30, 40, 7, f)}</g>`;
    const brooch = secret ? pair(dot(14, 29, 2.3, a, s) + seam('M14 23v2m-5 4h1', s, 1)) : '';
    switch (slot) {
      case 'head': return brooch + [
        path('M21 22Q22 6 42 6Q59 7 59 22Z', f, s) + gleam + box(19, 19, 42, 7, 3, a, s) + gem(40, 17, 7),
        path('M16 21Q30 12 60 17L65 22Q42 32 16 21Z', f, s) + seam('M24 22Q40 26 58 22', a, 2) + patch(48, 16, .95),
        pair(path('M39 18Q14 -4 20 21Q20 35 39 21Z', f, s) + seam('M26 17l8 3', a, 2)) + gem(40, 19, 8),
        path('M20 22L26 7Q40 3 54 7L60 22Z', f, s) + path('M24 15H56L64 25Q40 20 16 25Z', a, s) + patch(40, 12, .85),
        pair(path('M33 24L12 8Q10 22 17 21Q16 27 33 24Z', f, s) + seam('M14 14L26 22', a, 2)) + seam('M27 21Q40 26 53 21', s, 3) + gem(40, 21, 7),
        path('M22 22Q12 11 36 8L53 5Q68 6 57 21Z', f, s) + box(22, 19, 36, 5, 2, s, s) + patch(51, 15, .95),
        pair(seam('M14 34Q14 15 34 14', s, 3) + box(9, 26, 10, 17, 5, f, s) + patch(14, 34, .6)) + seam('M30 14Q40 10 50 14', a, 3) + gem(40, 13, 7),
        path('M26 22L29 4H51L54 22Z', f, s) + box(27, 14, 26, 6, 1, a, s) + box(17, 20, 46, 5, 2, f, s) + gem(40, 16, 6),
        pair(seam('M31 19L24 9', s, 2.5) + gem(23, 9, 7)) + path('M23 23Q40 5 57 23Q40 18 23 23', f, s),
        path('M18 22L15 10L32 16L40 3L48 16L65 10L62 22Q40 27 18 22Z', f, s) + seam('M23 20Q40 23 57 20', a, 2) + gem(40, 16, 7),
      ][cut];
      case 'face': {
        const lenses = rim => pair(eye + seam(rim, s, 3.2) + seam(rim, f, 1.5) + seam('M25 37l2-2', white)) + seam('M38 40q2-3 4 0') + patch(59, 34, .67);
        return brooch + [
          lenses('M22 40a8 8 0 1 0 16 0a8 8 0 1 0-16 0M22 39l-5-3'),
          pair(path('M15 42l10 4-5 6-7-5Z', f, s) + patch(19, 47, .61)),
          seam('M20 40Q9 46 18 54', s) + eye + dot(30, 40, 8, 'none', s) + dot(30, 40, 6.6, 'none', f) + gem(18, 54, 5.2),
          lenses('M21 34Q18 49 30 48Q38 48 38 34Z'),
          path('M28 47Q40 51 52 47L49 55Q40 60 31 55Z', f, s) + pair(seam('M29 49l-11-6M31 54l-12-5')) + patch(40, 53, .6),
          pair(seam('M12 43l9 3m-7 2 6 2', f, 2.5)) + patch(59, 46, .88),
          lenses('M22 34L38 35L37 45L33 48H25L21 45L17 32Z'),
          pair(seam('M14 30q-5 7 1 12', s, 2) + gem(15, 44, 6) + dot(15, 52, 2, a, s)),
          path('M33 48Q23 43 19 50Q27 57 36 52Z', f, s) + path('M47 48Q57 43 61 50Q53 57 44 52Z', f, s) + patch(40, 51, .74),
          pair(seam('M12 38L17 34L23 36', f, 3) + dot(21, 48, 2, a, s)) + gem(15, 36, 6),
        ][cut];
      }
      case 'neck': {
        const collar = path('M17 51Q40 60 63 51L60 58Q40 65 20 58Z', f, s);
        return [
          path('M57 55L71 53L67 60L74 65L56 63Z', f, s) + collar + patch(62, 57, .86),
          pair(path('M26 49Q0 22 3 49L9 48Q3 64 23 61Z', f, s) + seam('M6 39L20 55L9 53', a, 2) + patch(10, 43, .73)),
          pair(path('M39 57L24 51V64Z', f, s) + seam('M28 57l7 1', a)) + gem(40, 57, 5),
          pair(path('M26 49L9 60L4 75L30 71Z', f, s) + seam('M8 71L22 68', a, 2.5) + patch(13, 63, .85)),
          pair(seam('M20 52Q26 57 40 57', s, 3) + dot(25, 55, 2.5, f, s) + dot(31, 56, 2.5, a, s)) + gem(40, 57, 5.2),
          pair(path('M20 46Q-4 19 6 12Q18 9 23 29ZM22 42Q-3 33 5 54Q13 66 23 54Z', f, s) + patch(11, 24, .89) + dot(10, 48, 4, a, s)),
          collar + path('M27 55L17 74L13 66L6 67L17 53Z', f, s) + gem(19, 57, 6.3),
          pair(box(4, 36, 15, 30, 7, f, s) + box(5, 58, 12, 6, 2, a, s) + patch(11, 47, .77)),
          pair(path('M15 50L37 58L21 63L10 56Z', f, s) + patch(19, 56, .7)),
          seam('M55 69Q78 69 70 30', s) + path('M69 27l-4 6h8Z', a, s) + dot(68, 18, 11, f, s) + patch(68, 18, 1.1),
        ][cut];
      }
      case 'body': return path(K.BODY, f, s) + [
        pair(path('M14 55H21L33 78H23Z', a, s)),
        pair(seam('M16 70L32 56M18 75L33 62', a, 3)),
        path('M13 68Q22 61 31 68T49 68T67 68V79H13Z', a, s),
        pair(box(15, 65, 12, 8, 2, a, s) + seam('M16 68h10')),
        pair(path('M21 54L28 75L37 59Z', a, s)) + seam('M40 59v18'),
        pair(seam('M18 55v20M26 55v20M12 60h20M12 68h20', a, 2)),
        pair(path('M16 75L21 55H26L31 75Z', a, s) + dot(24, 58, 1.6, f, s)),
        seam('M14 58H66M14 70H66', a, 4),
        pair(path('M15 53L29 56L23 73L13 76Z', a, s) + dot(22, 59, 2, f, s)),
        pair(seam('M15 56L17 72L30 72L32 55', a, 3)),
      ][cut] + pair(patch(21, 68, .69)) + seam('M16 74Q40 77 64 74');
      case 'sign': return [
        box(27, 56, 26, 17, 4, f, s) + seam('M30 70h20', a),
        path('M40 54L53 58L50 69L40 76L30 69L27 58Z', f, s),
        box(34, 52, 12, 7, 2, a, s) + box(30, 57, 20, 18, 6, f, s) + seam('M34 61v5', white),
        box(25, 58, 30, 15, 3, f, s) + box(34, 54, 12, 5, 1, f, s) + dot(40, 65, 8, a, s),
        path('M26 55L49 55L53 59V75H26Z', f, s) + seam('M30 56v17m3 0h17', a, 2),
        dot(40, 65, 11, f, s) + dot(40, 65, 8, 'none', a),
        path('M29 57H50Q50 76 41 74H38Q29 75 29 57Z', f, s) + seam('M50 60q13 2 0 9M36 55q-3-3 0-5', s, 2),
        path('M26 62L34 55H46L54 62L40 76Z', f, s) + seam('M28 62h24M34 57l-3 5 8 12', a),
        box(27, 57, 26, 17, 2, f, s) + seam('M28 59L40 68L52 59', a, 2) + dot(40, 65, 7, f, s),
        box(27, 59, 26, 12, 5, f, s) + box(30, 55, 20, 20, 9, f, s) + pair(dot(27, 68, 1.5, a, s)),
      ][cut] + patch(40, 65, .86);
    }
  }

  // Serie, paleta, cortes, huecos de tienda, nivel inicial, bordado y nombre.
  const sets = [
    ['surf','tide','13042','bs',1,'M1 12Q3 1 14 4Q6 6 14 12Q10 16 1 12Z','Marea|Tide|Marée|Marea'],
    ['sprout','mint','82106','hf',7,'M2 14Q0 3 14 2Q14 15 2 14L10 6','Brote|Sprout|Pousse|Germoglio'],
    ['sun','citrus','45315','ns',13,'M8 0L10 5L16 3L13 9L16 13L10 12L8 16L6 12L0 13L3 9L0 3L6 5Z','Sol de miel|Honey sun|Soleil miel|Sole di miele'],
    ['berry','rose','24436','fb',19,'M3 5Q-1 9 8 15Q17 9 13 5L10 4L12 1L8 3L4 1L6 5ZM6 8h1M10 10h1','Fresa|Strawberry|Fraise|Fragola'],
    ['orbit','dusk','67529','hn',25,'M2 8a6 6 0 1 1 12 0a6 6 0 1 1-12 0M1 13L15 3','Órbita|Orbit|Orbite|Orbita'],
    ['rain','sky','38678','fs',31,'M1 8Q8-5 15 8H8V13Q4 17 4 12','Llovizna|Drizzle|Bruine|Pioggia'],
    ['camp','moss','50283','nb',37,'M1 14L8 1L15 14H10L8 9L6 14Z','Acampada|Camp|Bivouac|Campeggio'],
    ['cat','lilac','29854','hs',43,'M2 2L6 5H10L14 2L15 10Q8 18 1 10ZM5 9h1M10 9h1','Michi|Kitty|Minou|Micio'],
    ['disco','berry','76791','fn',49,'M6 11V3L14 1V10Q9 15 9 10L12 8V5L8 6V12Q2 18 2 13Z','Disco|Disco|Disco|Disco'],
    ['aurora','ink','91967','hb',55,'M1 10L4 3L8 8L12 1L15 7L11 14L8 10L4 15Z','Aurora|Aurora|Aurore|Aurora'],
    ['bread','cream','02634','bs',61,'M3 7Q-2 1 8 1Q18 1 13 7V14H3ZM6 6l1-2m2 2 1-2','Tostada|Toast|Tartine|Toast'],
    ['bolt','pop','16019','hf',67,'M8 1H14L9 7H14L3 15L6 9H1Z','Rayo|Bolt|Éclair|Lampo'],
    ['reef','rose','47527','ns',73,'M6 15V10Q0 10 1 4H4V7H6V1H9V9H12V5H15Q16 13 9 12V15Z','Coral|Coral|Corail|Corallo'],
    ['night','plum','73285','fb',79,'M11 1A7 7 0 1 0 15 12Q5 13 11 1Z','Luna|Moon|Lune|Luna'],
    ['snow','ice','04362','hn',85,'M8 0L10 5L15 4L12 8L15 12L10 11L8 16L6 11L1 12L4 8L1 4L6 5Z','Escarcha|Frost|Givre|Brina'],
    ['heart','pop','25148','fs',91,'M8 14L2 8Q-1 0 8 4Q17 0 14 8Z','Latido|Heartbeat|Battement|Battito'],
    ['lotus','jade','98400','nb',97,'M8 15Q0 12 1 5L5 7L8 1L11 7L15 5Q16 12 8 15ZM5 7L8 13L11 7','Loto|Lotus|Lotus|Loto'],
    ['film','coal','55793','hs',103,'M1 4H15V13H1ZM3 6h1m3 0h1m3 0h1M3 11h1m3 0h1m3 0h1','Cine|Cinema|Cinéma|Cinema'],
    ['pearl','lilac','31776','fn',109,'M5 14Q-2 5 3 4Q8-1 13 4Q18 5 11 14ZM5 5L7 12M11 5L9 12','Nácar|Pearl|Nacre|Perla'],
    ['hive','citrus','80851','hb',115,'M8 1L14 5V11L8 15L2 11V5ZM5 7H11M5 10H11','Colmena|Hive|Ruche|Alveare'],
    ['pixel','mint','66789','bs',121,'M1 5H5V2H11V5H15V13H11V10H5V13H1ZM5 7h1m4 0h1','Píxel|Pixel|Pixel|Pixel'],
    ['cafe','cocoa','52476','hf',127,'M3 13Q-2 5 10 1Q20 4 10 13Q6 16 3 13ZM4 13Q10 12 8 8T11 2','Moca|Mocha|Moka|Moka'],
    ['sail','sky','34058','ns',133,'M1 10H15L12 14H4ZM8 9V1L14 8ZM6 8H2L6 3Z','Velero|Sailboat|Voilier|Vela'],
    ['flame','pop','19347','fb',139,'M9 15Q-2 14 4 5L6 9L8 1Q20 13 9 15Z','Brasas|Embers|Braises|Braci'],
    ['pencil','sand','71204','hn',145,'M1 15L2 9L11 1L15 5L7 13ZM3 9L7 13M9 3L13 7','Boceto|Sketch|Croquis|Schizzo'],
    ['cactus','moss','03632','fs',151,'M6 15V11Q0 11 1 5H4V8H6V3Q8 -1 10 3V6H12V3H15Q16 10 10 10V15Z','Cactus|Cactus|Cactus|Cactus'],
    ['kite','rose','28921','nb',157,'M8 1L14 6L8 13L2 6ZM8 1V13Q9 16 13 14M2 6H14','Cometa|Kite|Cerf-volant|Aquilone'],
    ['bat','plum','45515','hs',163,'M1 3L6 6L8 3L10 6L15 3L14 11Q10 9 8 14Q6 9 2 11Z','Eco|Echo|Écho|Eco'],
    ['robot','ink','87190','fn',169,'M2 5H14V14H2ZM8 5V1M5 8v2M11 8v2','Autómata|Robot|Robot|Robot'],
    ['diamond','ice','90867','hb',175,'M1 6L5 2H11L15 6L8 15ZM1 6H15M6 6L8 14L10 6','Diamante|Diamond|Diamant|Diamante'],
    ['cherry','berry','29878','bs',181,'M3 10L8 1L13 10M6 12a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M15 12a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0','Cereza|Cherry|Cerise|Ciliegia'],
    ['cloud','ice','01542','hf',187,'M3 12Q-2 8 4 6Q8-2 12 6Q18 8 13 12Z','Nube|Cloud|Nuage|Nuvola'],
    ['pine','jade','34301','ns',193,'M8 1L14 8H11L15 13H9V15H7V13H1L5 8H2Z','Pinar|Pines|Pinède|Pineta'],
    ['compass','sand','72054','fb',199,'M1 15L6 6L15 1L10 10ZM6 6L10 10','Brújula|Compass|Boussole|Bussola'],
    ['vinyl','coal','66793','hn',205,'M1 8a7 7 0 1 1 14 0a7 7 0 1 1-14 0M6 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0M4 8q0-4 4-4','Vinilo|Vinyl|Vinyle|Vinile'],
    ['sorbet','cream','18436','fs',211,'M3 7H13L8 15ZM2 7Q3-3 10 3L14 7ZM6 10l3-2','Sorbete|Sorbet|Sorbet|Sorbetto'],
    ['bamboo','moss','53721','h',217,'M7 15V1H10V15ZM6 7H11M7 6Q2 6 1 1Q6 1 7 6M10 12Q10 7 15 7Q14 12 10 12','Bambú|Bamboo|Bambou|Bambù'],
    ['comet','sky','45117','n',225,'M15 1L12 9Q9 18 2 13Q-1 6 7 4ZM5 8L8 11','Meteorito|Meteor|Météore|Meteora'],
    ['caramel','rose','29258','b',233,'M1 4L5 6Q8 2 11 6L15 4V12L11 10Q8 14 5 10L1 12ZM6 10L9 5','Caramelo|Candy|Bonbon|Caramella'],
    ['anchor','tide','30485','s',241,'M8 14V5M5 3a3 2 0 1 0 6 0a3 2 0 1 0-6 0M4 7H12M1 9Q8 19 15 9M1 12V9H4M12 9H15V12','Ancla|Anchor|Ancre|Ancora'],
    ['ghost','lilac','87599','f',249,'M2 14V7Q8-4 14 7V14L11 12L8 15L5 12ZM6 7v2M10 7v2','Fantasma|Ghost|Fantôme|Fantasma'],
    ['pumpkin','citrus','01662','h',257,'M1 10Q0 2 8 4Q16 2 15 10Q14 16 8 14Q2 16 1 10M8 4L10 1M6 6Q4 10 6 13M10 6Q12 10 10 13','Calabaza|Pumpkin|Citrouille|Zucca'],
    ['magnet','pop','66130','n',265,'M1 2H5V9Q8 13 11 9V2H15V10Q8 20 1 10ZM1 5H5M11 5H15','Imán|Magnet|Aimant|Magnete'],
    ['wave','mint','13046','b',273,'M1 6Q4 3 8 6T15 6V11Q12 14 8 11T1 11Z','Laguna|Lagoon|Lagon|Laguna'],
    ['quill','plum','72874','s',281,'M2 15L12 4M4 12Q2 1 15 1L14 7L10 8L12 10L4 12','Pluma|Quill|Plume|Piuma'],
    ['castle','dusk','94301','f',289,'M2 2H5V5H7V2H9V5H11V2H14V14H10V10H6V14H2Z','Fortaleza|Fortress|Forteresse|Fortezza'],
    ['lemon','citrus','35927','h',297,'M1 8Q8-3 15 8Q8 19 1 8ZM4 8H12M8 4V12','Limón|Lemon|Citron|Limone'],
    ['corolla','berry','28558','n',305,'M8 5C2-2 1 6 5 8C-1 13 6 16 8 11C11 17 17 11 11 8C17 3 11-1 8 5ZM7 8h2','Dalia|Dahlia|Dahlia|Dalia'],
    ['dragon','jade','49183','b',313,'M1 14L4 3L8 6L13 1L11 8L15 11L9 14L7 11ZM7 8h1','Dragón|Dragon|Dragon|Drago'],
    ['chess','coal','90295','s',321,'M4 14L7 8Q1 4 8 1Q15 4 9 8L12 14ZM5 9H11','Ajedrez|Chess|Échecs|Scacchi'],
    ['sushi','cream','54666','f',329,'M1 6Q7-1 15 6V12Q8 16 1 12ZM1 6Q8 11 15 6M6 5h4','Sushi|Sushi|Sushi|Sushi'],
    ['sand','sand','31012','h',337,'M3 1H13Q13 6 9 8Q13 10 13 15H3Q3 10 7 8Q3 6 3 1ZM5 4H11M6 13H10','Dunas|Dunes|Dunes|Dune'],
    ['whale','tide','05540','n',345,'M1 10Q1 3 8 7L11 9L11 4L13 6L15 5Q15 14 7 14Q2 14 1 10ZM4 9h1','Ballena|Whale|Baleine|Balena'],
    ['maple','pop','18334','b',353,'M8 15V12L1 9L4 8L2 4L6 6L8 1L10 6L14 4L12 8L15 9L8 12','Arce|Maple|Érable|Acero'],
    ['rune','dusk','72977','s',361,'M8 1L14 8L8 15L2 8ZM8 5V11M5 8H11','Runa|Rune|Rune|Runa'],
    ['lab','mint','80702','f',369,'M5 1H11L10 6L15 14H1L6 6ZM5 9H11M7 12h1','Laboratorio|Lab|Labo|Laboratorio'],
    ['cookie','cocoa','23456','h',377,'M9 1Q8 7 15 7A7 7 0 1 1 9 1ZM4 7h1m2 4h1m3-2h1','Galleta|Cookie|Biscuit|Biscotto'],
    ['camera','ink','67783','n',385,'M1 5H5L6 2H10L11 5H15V14H1ZM5 9a3 3 0 1 0 6 0a3 3 0 1 0-6 0','Foto|Photo|Photo|Foto'],
    ['plasma','plum','46119','b',393,'M1 8H4L6 2L10 14L12 8H15L12 11L10 15L6 6L4 10Z','Plasma|Plasma|Plasma|Plasma'],
    ['gold','citrus','99895','s',401,'M8 1L10 6L15 8L10 10L8 15L6 10L1 8L6 6ZM8 7v2','Destello|Spark|Éclat|Scintilla'],
  ];
  const types = [
    'Tocado|Headgear|Coiffe|Copricapo', 'Adorno|Charm|Ornement|Ornamento', 'Accesorio|Accessory|Accessoire|Accessorio',
    'Traje|Suit|Tenue|Abito', 'Objeto|Prop|Objet|Oggetto',
  ];
  const behind = (slot, cut) => slot === 'neck' && [1, 3, 5, 7, 9].includes(cut);
  for (const [key, palette, cuts, sale, level, motif, title] of sets) {
    let step = 0;
    slots.forEach((slot, i) => {
      const cut = Number(cuts[i]), price = [90, 60, 80, 140, 50][i] + 10 * cut;
      const req = sale.includes(slot[0]) ? 'shop:' + price : 'lv:' + (level + step++ * 2);
      const full = title.split('|').map((name, j) => name + ' · ' + types[i].split('|')[j]).join('|');
      register('kb_' + key + '_' + slot, slot, req, full, () => piece(slot, cut, palette, motif), behind(slot, cut));
    });
  }

  // Capuchas de tienda. Una oreja, aleta o antena reflejada a cada lado.
  const hoods = [
    ['moth','lilac',5,'M28 22Q9 12 16 3Q27 3 28 22Z','M16 5L24 15M21 5L25 10','Polilla lunar|Luna moth|Papillon de nuit|Falena lunare'],
    ['shark','tide',18,'M12 30L3 10Q19 11 25 25Z','M8 16L17 23','Tiburón azul|Blue shark|Requin bleu|Squalo blu'],
    ['lynx','sand',7,'M13 25L12 3L30 18Z','M17 20L16 11L23 18Z','Lince solar|Sun lynx|Lynx solaire|Lince solare'],
    ['axolotl','rose',2,'M19 30Q-3 31 8 24Q-4 14 12 18Q6 1 17 10L24 24Z','M9 20L18 24M14 13L19 21','Ajolote rosa|Pink axolotl|Axolotl rose|Axolotl rosa'],
    ['ram','cream',17,'M28 26C35 2 3 3 8 23Q12 35 23 25Z','M22 18Q12 11 13 23Q18 28 19 21','Carnero de nube|Cloud ram|Bélier nuage|Ariete nuvola'],
    ['slug','mint',36,'M22 22L17 13A6 6 0 1 1 22 9L29 19Z','M14 8L17 8','Babosa marina|Sea slug|Limace de mer|Lumaca marina'],
    ['owl','dusk',14,'M12 24Q16 16 9 6L34 16L26 26Z','M17 13L23 19M17 18L20 21','Búho polar|Polar owl|Hibou polaire|Gufo polare'],
    ['stag','cocoa',20,'M22 24L8 13L6 4L11 5L14 12L19 14L18 2L22 3L25 15L30 21Z','M11 10L18 17L24 20','Ciervo del bosque|Forest stag|Cerf des bois|Cervo del bosco'],
    ['orca','ink',52,'M21 29Q3 28 2 14Q20 11 25 24Z','M7 17Q14 16 19 23Z','Orca nocturna|Night orca|Orque nocturne|Orca notturna'],
    ['bunny','berry',38,'M19 25Q3 4 16 2Q25 1 29 21Z','M16 6Q16 12 22 18','Conejo de mora|Berry bunny|Lapin mûre|Coniglio mora'],
    ['crab','pop',12,'M21 26Q3 22 8 6L16 14L20 3Q31 14 21 26Z','M12 17L19 21','Cangrejo rojo|Red crab|Crabe rouge|Granchio rosso'],
    ['seal','ice',4,'M24 26Q15 34 8 25Q4 14 17 16L25 20Z','M12 21L19 23','Foca de hielo|Ice seal|Phoque des glaces|Foca di ghiaccio'],
    ['gecko','jade',47,'M16 31Q4 21 15 11Q29 5 31 21Z','M14 21Q14 13 22 15Q29 20 21 24Z','Geco tropical|Tropical gecko|Gecko tropical|Geco tropicale'],
    ['phoenix','citrus',13,'M22 29L4 16L14 17L6 6L21 12L22 2L30 22Z','M15 13L23 20L21 14','Fénix dorado|Golden phoenix|Phénix doré|Fenice dorata'],
  ];
  hoods.forEach(([key, palette, index, ear, detail, name], i) => {
    const id = 'kb_hood_' + key, [f, s, a] = colors(palette), motif = sets[index][5];
    register(id, 'body', 'shop:' + (200 + 20 * (i % 6)), name, () => piece('body', i % 10, palette, motif));
    K.HOODS[id] = {
      ears: () => pair(path(ear, f, s, 1.6) + path(detail, a, a, 2)),
      pat: pair(path(['M10 28L24 29L13 34L19 38L9 43Z','M9 36Q21 39 15 53L8 52Z','M20 17L31 26L14 25Z'][i % 3], a)),
      top: `<g transform="translate(34 17) scale(.75)">${path(motif, a, s)}</g>` + pair(dot(28, 26, 1.8, a, s)),
    };
  });

  // Las pistas son locales. No se guarda la respuesta, solo el hallazgo en el mapa de logros.
  const puzzles = K.puzzles = {};
  const riddles = [
    // Clave estable, respuesta, hueco/corte, paleta, motivo, título y pista.
    ['stitch','kaws','f1','coal','M1 4L6 12M6 4L1 12M10 4L15 12M15 4L10 12','Puntada doble|Double stitch|Double couture|Doppio punto','Artista de figuras de vinilo con dos equis|Vinyl toy artist with two Xs|Artiste du vinyle aux deux X|Artista del vinile con due X'],
    ['stack','tetris','s4','sky','M1 14V9H6V5H10V1H15V14ZM1 9H15M6 5H15M6 9V14M10 1V9','Fila perfecta|Perfect row|Ligne parfaite|Fila perfetta','Caen bloques y desaparecen filas|Falling blocks and vanishing rows|Blocs qui tombent et lignes qui disparaissent|Blocchi in caduta e righe che spariscono'],
    ['cave','minecraft','h3','moss','M2 5L8 2L14 5V12L8 15L2 12ZM2 5L8 8L14 5M8 8V15','Veta cúbica|Cube vein|Veine cubique|Vena cubica','Pica, fabrica y construye con cubos|Mine, craft and build with cubes|Mine et construis avec des cubes|Scava e costruisci con i cubi'],
    ['door','portal','n1','tide','M4 1C-1 1-1 15 4 15S9 1 4 1M12 1C7 1 7 15 12 15S17 1 12 1','Otra salida|Other exit|Autre sortie|Altra uscita','Dos óvalos y una tarta de mentira|Two ovals and a cake that is a lie|Deux ovales et un gâteau mensonger|Due ovali e una torta bugiarda'],
    ['field','stardewvalley/stardew','b6','jade','M4 2Q15 4 12 12L7 15L2 9ZM7 5L8 12','Cosecha estelar|Star harvest|Récolte astrale|Raccolto stellare','Granja heredada en Pueblo Pelícano|Inherited farm in Pelican Town|Ferme héritée à Pélican Ville|Fattoria ereditata a Pelican Town'],
    ['summit','celeste','n6','rose','M1 13L7 2L10 7L12 5L15 13ZM5 6L8 8L10 7','Última cima|Final peak|Dernier sommet|Ultima vetta','Madeline escala una montaña|Madeline climbs a mountain|Madeline gravit une montagne|Madeline scala una montagna'],
    ['ring','sonic','s5','sky','M6 4C14-4 20 9 10 13Q3 15 6 4ZM1 5H4M0 9H3M2 13H4','A toda velocidad|Top speed|Pleine vitesse|A tutta velocità','Erizo azul y anillos|Blue hedgehog and rings|Hérisson bleu et anneaux|Riccio blu e anelli'],
    ['pipe','mario/supermario','h7','pop','M1 3H15V7H1ZM4 7V14H12V7M7 10V13','Atajo verde|Green shortcut|Raccourci vert|Scorciatoia verde','Fontanero de las tuberías verdes|Plumber of the green pipes|Plombier des tuyaux verts|Idraulico dei tubi verdi'],
    ['forest','zelda/thelegendofzelda','b8','moss','M1 11L7 2L15 7L8 15ZM4 11L9 5M9 11L12 8','Bosque oculto|Hidden forest|Forêt cachée|Bosco nascosto','Princesa de Hyrule|Princess of Hyrule|Princesse d’Hyrule|Principessa di Hyrule'],
    ['maze','pacman','f6','citrus','M2 14V2H14V14H7V7H10M2 10H4M6 4H12','Laberinto|Maze|Labyrinthe|Labirinto','Come puntos y esquiva fantasmas|Eat dots and dodge ghosts|Mange les points et évite les fantômes|Mangia punti ed evita fantasmi'],
    ['bell','animalcrossing','s2','mint','M2 13L4 10Q3 2 8 3Q13 2 12 10L14 13ZM7 15H9','Isla de bayas|Bell island|Île aux clochettes|Isola delle stelline','Vecinos y una hipoteca con Tom Nook|Neighbours and a Tom Nook mortgage|Voisins et emprunt chez Tom Nook|Vicini e un mutuo con Tom Nook'],
    ['crew','amongus','h6','pop','M8 1L15 14H1ZM8 6V9M8 12h.2','Reunión|Meeting|Réunion|Riunione','Un impostor entre tripulantes|An impostor among crewmates|Un imposteur parmi les équipiers|Un impostore tra i membri'],
    ['silk','hollowknight','n5','ink','M8 15Q1 12 3 4L7 7L8 1L10 7L14 3Q14 13 8 15','Seda hueca|Hollow silk|Soie creuse|Seta vuota','Caballero diminuto en Hallownest|Little knight in Hallownest|Petit chevalier à Hallownest|Piccolo cavaliere a Hallownest'],
    ['mercy','undertale','b7','coal','M8 14L2 9V4H6L8 6L10 4H14V9ZM5 10H11','Piedad|Mercy|Pitié|Pietà','Sans, Papyrus y la ruta pacifista|Sans, Papyrus and the pacifist route|Sans, Papyrus et la voie pacifiste|Sans, Papyrus e la via pacifista'],
    ['bonfire','darksouls','s6','coal','M3 11Q0 6 7 2L7 7L12 3Q17 10 9 12ZM2 15L14 13','Descanso|Rest|Repos|Riposo','Hogueras y Estus en Lordran|Bonfires and Estus in Lordran|Feux et Estus à Lordran|Falò ed Estus a Lordran'],
    ['grace','eldenring','h9','dusk','M8 15Q0 7 12 1Q7 6 10 9L15 6Q14 13 8 15','Gracia|Grace|Grâce|Grazia','Sinluz en las Tierras Intermedias|Tarnished in the Lands Between|Sans-éclat en Entre-terre|Senzaluce nell’Interregno'],
    ['record','hades','n3','berry','M7 15L1 7L5 2L9 5L13 2L15 8ZM8 7V12','Fuga infernal|Hell escape|Évasion infernale|Fuga infernale','Zagreo intenta escapar del inframundo|Zagreus tries to escape the underworld|Zagreus tente de quitter les Enfers|Zagreo fugge dagli Inferi'],
    ['ink','splatoon','f5','plum','M5 1L9 5L15 3L12 9L14 14L8 12L3 15L4 9L0 6Z','Mancha|Splat|Tache|Macchia','Calamares y combates de tinta|Squids and ink battles|Calmars et batailles d’encre|Calamari e battaglie di inchiostro'],
    ['dash','geometrydash','s0','lilac','M1 12L5 4L9 12L13 4L15 12ZM4 2H9','Salto rítmico|Rhythm jump|Saut rythmé|Salto ritmico','Cubo que salta pinchos al ritmo|A cube jumps spikes to the beat|Un cube saute en rythme sur des pics|Un cubo salta punte a ritmo'],
    ['bus','fortnite','n9','sky','M1 5Q8-2 15 5L10 10H6ZM5 12H11V15H5Z','Parada aérea|Sky stop|Arrêt aérien|Fermata aerea','Autobús de batalla y tormenta|Battle Bus and storm|Bus de combat et tempête|Bus della battaglia e tempesta'],
    ['switch','pokemon','h1','rose','M1 13L8 2L15 13H10L8 9L6 13ZM8 5V7','Ruta inicial|First route|Première route|Prima strada','Elige entre Bulbasaur, Charmander y Squirtle|Choose Bulbasaur, Charmander or Squirtle|Choisis Bulbizarre, Salamèche ou Carapuce|Scegli Bulbasaur, Charmander o Squirtle'],
    ['turbo','rocketleague','b1','tide','M1 4L9 6L15 1L12 10L4 14L7 9Z','Turbo|Boost|Turbo|Turbo','Fútbol con coches propulsados|Football with rocket cars|Foot avec des voitures fusées|Calcio con auto a razzo'],
    ['radio','bioshock','f2','jade','M1 11L4 3L7 11L10 6L15 11L8 15Z','Abisal|Abyss|Abysse|Abisso','La ciudad submarina de Rapture|Underwater city of Rapture|La ville sous-marine de Rapture|La città sommersa di Rapture'],
    ['goose','untitledgoosegame/goosegame','h5','cream','M1 10Q6 13 6 6Q6 0 11 3L15 5L10 6Q12 17 2 14Z','Caos con plumas|Feathered chaos|Chaos à plumes|Caos piumato','Un ganso sin título roba un rastrillo|An untitled goose steals a rake|Une oie sans titre vole un râteau|Un’oca senza titolo ruba un rastrello'],
    ['time','outerwilds','s7','sand','M7 1L11 7L15 7L11 11L9 15L5 12L2 5Z','Bucle solar|Solar loop|Boucle solaire|Anello solare','Bucle espacial de 22 minutos y los Nomai|22-minute space loop and the Nomai|Boucle spatiale de 22 minutes et les Nomaï|Ciclo spaziale di 22 minuti e i Nomai'],
    ['plumb','thesims/lossims/sims/lessims','n4','mint','M2 5L8 2L14 5V11L8 14L2 11ZM5 8H11M8 5V11','Sul sul|Sul sul|Sul sul|Sul sul','Simulador de vida en simlish|Life simulator in Simlish|Simulateur de vie en simlish|Simulatore di vita in simlish'],
    ['beans','fallguys','b3','berry','M2 7Q5-3 12 4Q17 10 11 14Q3 16 2 7ZM5 6L10 10','Tropiezo|Stumble|Chute|Inciampo','Judías de colores en carreras de obstáculos|Colourful beans racing past obstacles|Haricots colorés et course à obstacles|Fagioli colorati in gare a ostacoli'],
    ['stray','stray','f7','sand','M2 9H5L7 6H10L12 9H15V14L8 12L2 14ZM3 4H4M12 4H13','Bigotes neón|Neon whiskers|Moustaches néon|Baffi neon','Gato callejero y dron B-12|Stray cat and B-12 drone|Chat errant et drone B-12|Gatto randagio e drone B-12'],
    ['cards','balatro','s8','pop','M1 4L10 1L14 12L5 15ZM5 7L9 6L10 10L6 11Z','Comodín|Joker|Joker|Jolly','Póquer roguelike con comodines|Roguelike poker with jokers|Poker roguelike avec jokers|Poker roguelike con jolly'],
    ['tea','cuphead','h0','cream','M2 6H12Q12 16 7 14Q2 14 2 6M12 7Q18 7 11 11M5 4L9 1','Porcelana|Porcelain|Porcelaine|Porcellana','Una taza y su hermano Mugman|A cup and his brother Mugman|Une tasse et son frère Mugman|Una tazza e suo fratello Mugman'],
    ['desert','journey','n0','citrus','M1 10L9 3L15 10L11 14L8 9L5 14Z','Arena viajera|Wandering sand|Sable nomade|Sabbia nomade','Viaje por las dunas con bufanda mágica|Desert journey with a magic scarf|Voyage dans les dunes avec une écharpe magique|Viaggio nel deserto con sciarpa magica'],
    ['horizon','nomanssky','b9','dusk','M1 3L8 8L15 3L12 12L8 15L4 12Z','Horizonte|Horizon|Horizon|Orizzonte','Explora galaxias y busca el Atlas de Hello Games|Explore galaxies and find the Atlas by Hello Games|Explore les galaxies et cherche l’Atlas de Hello Games|Esplora galassie e cerca l’Atlante di Hello Games'],
    ['marine','subnautica','f3','tide','M2 8L7 2L14 8L11 14L8 10L5 14Z','Inmersión|Dive|Plongée|Immersione','Sobrevive bajo el agua en 4546B|Survive underwater on 4546B|Survis sous l’eau sur 4546B|Sopravvivi sott’acqua su 4546B'],
    ['bricks','lego','s9','citrus','M1 5H15V14H1ZM3 5V2H6V5M10 5V2H13V5M5 10H11','Encaje|Snap fit|Assemblage|Incastro','Ladrillos daneses de cuatro letras|Danish building bricks in four letters|Briques danoises en quatre lettres|Mattoncini danesi in quattro lettere'],
    ['stencil','banksy','n9','coal','M2 1L14 4L8 8L13 14L3 11L6 7Z','Plantilla|Stencil|Pochoir|Stencil','Artista callejero de la niña con globo|Street artist behind Girl with Balloon|Artiste de rue de La Petite Fille au ballon|Artista di strada della bambina col palloncino'],
    ['dots','kusama/yayoikusama','h2','pop','M1 5a3 3 0 1 0 6 0a3 3 0 1 0-6 0M9 10a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 12h1M11 3h1','Lunares|Polka dots|Pois|Pois','Yayoi, espejos y lunares infinitos. ¿Apellido?|Yayoi, mirrors and endless dots. Surname?|Yayoi, miroirs et pois infinis. Nom de famille ?|Yayoi, specchi e pois infiniti. Cognome?'],
    ['melt','dali/salvadordali','f8','sand','M2 3Q15-1 14 7Q13 17 10 15L7 9Q0 11 2 3ZM6 3L7 6H10','Tiempo blando|Soft time|Temps mou|Tempo molle','Pintor de los relojes blandos|Painter of melting clocks|Peintre des montres molles|Pittore degli orologi molli'],
    ['sound','daftpunk','h6','ink','M1 8H4V12H1ZM6 2H9V14H6ZM11 5H14V12H11Z','Dúo eléctrico|Electric duo|Duo électrique|Duo elettrico','Dúo francés de cascos robóticos y Get Lucky|French robot-helmet duo behind Get Lucky|Duo français casqué de Get Lucky|Duo francese con caschi robotici di Get Lucky'],
    ['raincode','matrix/thematrix','b5','ink','M2 1V12M6 4V15M10 1V9M14 6V13M9 12H11M1 15H3','Lluvia digital|Digital rain|Pluie numérique|Pioggia digitale','Neo elige entre dos pastillas|Neo chooses between two pills|Néo choisit entre deux pilules|Neo sceglie tra due pillole'],
    ['fold','origami','s8','ice','M1 5L8 7L15 1L12 12L6 15ZM8 7L6 15L12 12','Pliegue|Fold|Pli|Piega','Arte japonés de doblar papel|Japanese art of folding paper|Art japonais du pliage de papier|Arte giapponese di piegare la carta'],
    ['trace','konami/konamicode','f9','mint','M1 7L4 3L7 7H5V13H3V7ZM9 9L12 13L15 9H13V3H11V9Z','Secuencia|Sequence|Séquence|Sequenza','¿De quién es el código ↑↑↓↓←→←→BA?|Whose code is ↑↑↓↓←→←→BA?|À qui est le code ↑↑↓↓←→←→BA ?|Di chi è il codice ↑↑↓↓←→←→BA?'],
    ['home','pouchbyte','n7','cocoa','M6 3L1 8L6 13M10 3L15 8L10 13M9 4L7 12','Bolsillo de Kibi|Kibi’s pocket|Poche de Kibi|Tasca di Kibi','La app donde vive Kibi|The app where Kibi lives|L’appli où vit Kibi|L’app dove vive Kibi'],
  ];
  for (const [key, answers, design, palette, motif, title, clue] of riddles) {
    const slot = slots.find(sl => sl[0] === design[0]), cut = Number(design[1]), req = 'egg_kb_' + key;
    register('kb_find_' + key, slot, req, title, () => piece(slot, cut, palette, motif, true), behind(slot, cut));
    puzzles[req] = answers.split('/');
    names('clue.' + req, clue);
  }
  puzzles.egg_wip = ['wip'];
  puzzles.egg_87 = ['1987'];
  names('clue.egg_wip', 'Work In Progress. ¿Sus tres iniciales?|Work In Progress. Three initials?|Work In Progress. Les trois initiales ?|Work In Progress. Le tre iniziali?');
  names('clue.egg_87', 'Año completo del mordisco del 87|Year of the bite of ’87|Année de la morsure de 87|Anno del morso dell’87');
  names('clue.egg_night', 'Supera un nivel antes de las 6 de la mañana.|Pass a level before 6 am.|Réussis un niveau avant 6 h du matin.|Supera un livello prima delle 6 del mattino.');
  names('clue.egg_honk', 'Toca a Kibi cinco veces seguidas.|Tap Kibi five times in a row.|Touche Kibi cinq fois de suite.|Tocca Kibi cinque volte di fila.');
  names('clue.egg_six', 'Sigue en la app cuando den las seis de la mañana.|Stay in the app as the clock strikes 6 am.|Reste dans l’appli au passage à 6 h du matin.|Resta nell’app allo scoccare delle 6 del mattino.');
  names('closet.secrets', 'Secretos|Secrets|Secrets|Segreti');
  names('closet.clue', 'Pista|Hint|Indice|Indizio');
  names('closet.answer', 'Tu respuesta|Your answer|Ta réponse|La tua risposta');
  names('closet.check', 'Comprobar|Check|Vérifier|Verifica');
  names('closet.retry', 'Prueba otra vez|Try again|Réessaie|Riprova');
  names('closet.found', '¡Has descubierto {o}!|You found {o}!|Tu as trouvé {o} !|Hai trovato {o}!');
  names('closet.search', 'Buscar en esta sección|Search this section|Rechercher ici|Cerca in questa sezione');
  names('closet.all', 'Todo|All|Tout|Tutto');
  names('closet.mine', 'En propiedad|Owned|Obtenus|Ottenuti');
  names('closet.missing', 'Por conseguir|Missing|À obtenir|Da ottenere');
  names('closet.empty', 'Sin resultados|No results|Aucun résultat|Nessun risultato');
  names('closet.prev', 'Anterior|Previous|Précédent|Precedente');
  names('closet.next', 'Siguiente|Next|Suivant|Avanti');
  names('closet.browse', 'Catálogo|Catalogue|Catalogue|Catalogo');
  names('closet.lead', 'Toca una silueta para ver su pista.|Tap a silhouette for a clue.|Touche une silhouette pour un indice.|Tocca una sagoma per un indizio.');
  for (const l of Object.keys(labels)) if (g.I18N?._dict[l]) g.I18N.add(l, labels[l]);
})(window);
