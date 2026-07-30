import { cap, clamp, hashStr, mulberry32, shade, truncate } from './utils.js';

/* ================= THE READER ================= */
var COLOR_WORDS = [
  ['crimson', '#A5313E'],
  ['scarlet', '#C03427'],
  ['ruby', '#9B2242'],
  ['cherry', '#C0304A'],
  ['red', '#C6423A'],
  ['blush', '#E8B4B8'],
  ['rose gold', '#DFA48E'],
  ['rose', '#D06A8C'],
  ['pink', '#E58FB1'],
  ['magenta', '#C2439B'],
  ['fuchsia', '#C74BA0'],
  ['lavender', '#A48FD0'],
  ['lilac', '#B294C7'],
  ['violet', '#6A4FA8'],
  ['purple', '#7C4FA0'],
  ['plum', '#7E4668'],
  ['mauve', '#9E7B96'],
  ['amethyst', '#8A5FB8'],
  ['indigo', '#4B4E9E'],
  ['midnight', '#2B2F4A'],
  ['navy', '#2E3F73'],
  ['sapphire', '#2F5BA8'],
  ['cobalt', '#3159B5'],
  ['azure', '#3D8FD1'],
  ['sky', '#7FB4DF'],
  ['periwinkle', '#93A6E0'],
  ['blue', '#4A6FBF'],
  ['turquoise', '#37B3AD'],
  ['teal', '#2E8B8B'],
  ['cyan', '#4FBFD1'],
  ['aqua', '#63C6C9'],
  ['seafoam', '#93CDB4'],
  ['emerald', '#2F8F5B'],
  ['jade', '#3E9B77'],
  ['moss', '#6B8A4E'],
  ['sage', '#9BAE8A'],
  ['mint', '#8FD0A8'],
  ['lime', '#9BC53D'],
  ['olive', '#7A8A45'],
  ['green', '#4E8A4E'],
  ['golden', '#CDA53A'],
  ['gold', '#CDA53A'],
  ['honey', '#D8AB4B'],
  ['amber', '#D99B2F'],
  ['saffron', '#E0A32C'],
  ['butter', '#EBD48A'],
  ['lemon', '#E6D64F'],
  ['yellow', '#E3C33F'],
  ['tangerine', '#E08A3C'],
  ['orange', '#DD8033'],
  ['rust', '#B15C2E'],
  ['apricot', '#E9A05C'],
  ['peach', '#EFAF87'],
  ['coral', '#E77F6B'],
  ['salmon', '#E98973'],
  ['terracotta', '#C4694A'],
  ['ivory', '#EDE7D3'],
  ['cream', '#EFE6C8'],
  ['pearl', '#E9E6DE'],
  ['bone', '#E4DECB'],
  ['snow', '#F4F2EA'],
  ['white', '#F2EFE2'],
  ['silver', '#C6C9CC'],
  ['pewter', '#A6ABAB'],
  ['ash', '#B0B0A8'],
  ['grey', '#9A9C9A'],
  ['gray', '#9A9C9A'],
  ['charcoal', '#5A5A58'],
  ['obsidian', '#3A3742'],
  ['onyx', '#3C3A40'],
  ['black', '#463F4C'],
  ['chocolate', '#6B4630'],
  ['mahogany', '#7A4028'],
  ['brown', '#8A5E3B'],
  ['tan', '#C0A075'],
  ['bronze', '#A87A3E'],
  ['copper', '#B4642F'],
  ['brass', '#B99441'],
];
function colorOf(word) {
  if (!word) return null;
  word = word.toLowerCase().trim();
  for (var i = 0; i < COLOR_WORDS.length; i++) if (COLOR_WORDS[i][0] === word) return COLOR_WORDS[i][1];
  return null;
}
var COLOR_ALT = COLOR_WORDS.map(function (c) {
  return c[0];
})
  .join('|')
  .replace(/ /g, '\\s');
var NUM_WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  dozen: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  eighteen: 18,
  twenty: 20,
};
var SEED_PALETTES = [
  ['#D06A8C', '#EFAF87', '#E3C33F'],
  ['#6A4FA8', '#A48FD0', '#EBD48A'],
  ['#4A6FBF', '#7FB4DF', '#EDE7D3'],
  ['#DD8033', '#E3C33F', '#C6423A'],
  ['#2F8F5B', '#8FD0A8', '#EFE6C8'],
  ['#C2439B', '#E58FB1', '#E6D64F'],
  ['#C03427', '#E98973', '#CDA53A'],
  ['#37B3AD', '#93CDB4', '#EFE6C8'],
];

function interpret(fields, keepSeed) {
  var text = [
    fields.colors,
    fields.description,
    fields.name,
    fields.height,
    fields.habitat,
    fields.magic,
    fields.fragrance,
  ]
    .join(' . ')
    .toLowerCase();
  var seed =
    keepSeed !== null && keepSeed !== undefined
      ? keepSeed
      : (hashStr(fields.name || 'flower') ^ Math.floor(Math.random() * 0xffffff)) >>> 0;
  var rng = mulberry32(seed);
  var read = [];
  function note(k, v) {
    read.push({ k: k, v: v });
  }
  function has(re) {
    return re.test(text);
  }
  function grab(re) {
    var m = re.exec(text);
    return m ? m[1] : null;
  }

  /* --- colours, positional --- */
  var CC = '\\b(' + COLOR_ALT + ')\\b';
  var found = [];
  COLOR_WORDS.forEach(function (cw) {
    var m2 = new RegExp('\\b' + cw[0].replace(/ /g, '\\s') + '\\b').exec(text);
    if (!m2) return;
    if (
      found.some(function (f) {
        return f.hex === cw[1];
      })
    )
      return;
    found.push({ idx: m2.index, word: cw[0], hex: cw[1] });
  });
  /* a longer colour name wins over a shorter one starting at the same place */
  found = found.filter(function (f) {
    return !found.some(function (o) {
      return o !== f && o.idx === f.idx && o.word.length > f.word.length;
    });
  });
  found.sort(function (a, b) {
    return a.idx - b.idx;
  });

  var tipCol =
    colorOf(grab(new RegExp(CC + '[-\\s]tipp?ed'))) ||
    colorOf(grab(new RegExp(CC + '\\s+tips\\b'))) ||
    colorOf(grab(new RegExp('\\btips?\\b[^.]{0,14}?' + CC))) ||
    colorOf(grab(new RegExp('\\bfades?\\s+(?:to|into)\\s+(?:a\\s+)?' + CC))) ||
    colorOf(grab(new RegExp('\\bedged?\\s+(?:in|with)\\s+' + CC))) ||
    colorOf(grab(new RegExp(CC + '\\s+edges\\b')));
  var ctrCol =
    colorOf(grab(new RegExp(CC + '\\s+(?:center|centre|heart|throat|eye|core)\\b'))) ||
    colorOf(grab(new RegExp('\\b(?:center|centre|heart|throat|eye|core)\\b[^.]{0,14}?' + CC)));
  var veinCol =
    colorOf(grab(new RegExp(CC + '\\s+veins\\b'))) ||
    colorOf(grab(new RegExp('\\bveins?\\b[^.]{0,14}?' + CC)));
  var spotCol =
    colorOf(grab(new RegExp(CC + '\\s+(?:spots|speckles|dots|freckles)\\b'))) ||
    colorOf(grab(new RegExp('\\b(?:spotted|speckled|freckled|streaked|striped)\\s+(?:with\\s+)?' + CC)));

  var palette;
  if (has(/rainbow|every colou?r|all the colou?rs/)) palette = ['#C6423A', '#E3C33F', '#4A6FBF'];
  else if (found.length)
    palette = found.slice(0, 3).map(function (f) {
      return f.hex;
    });
  else palette = SEED_PALETTES[Math.floor(rng() * SEED_PALETTES.length)].slice();
  while (palette.length < 3) palette.push(shade(palette[palette.length - 1], 0.28));

  var base = palette[0];
  var tip = tipCol || (found.length > 1 ? palette[1] : shade(base, 0.34));
  var ctr = ctrCol || (found.length > 2 ? palette[2] : shade(base, -0.2));
  if (!ctrCol && !has(new RegExp(CC + '\\s+(?:center|centre)\\b'))) {
    if (found.length < 3) ctr = '#D8AB4B';
  }
  if (found.length)
    note(
      'colour',
      found
        .slice(0, 3)
        .map(function (f) {
          return f.word;
        })
        .join(' + '),
    );
  else note('colour', 'invented for you');
  if (tipCol) note('tips', 'painted separately');
  if (ctrCol) note('centre', 'its own colour');

  /* --- petal count & rings --- */
  var petals = null;
  var m = /(\d+)\s*(?:[a-z]+\s+){0,2}petal/.exec(text);
  if (m) petals = parseInt(m[1], 10);
  if (petals === null)
    for (var w in NUM_WORDS) {
      if (new RegExp('\\b' + w + '\\s*(?:[a-z]+\\s+){0,2}petal').test(text)) {
        petals = NUM_WORDS[w];
        break;
      }
    }
  if (petals === null && has(/\b(?:many|countless|hundreds|dozens|lots of|innumerable)[^.]{0,18}petal/))
    petals = 16 + Math.floor(rng() * 8);
  if (petals === null && has(/\b(?:peony|pompom|pom-pom|chrysanthemum|carnation)/))
    petals = 18 + Math.floor(rng() * 6);
  if (petals === null && has(/\b(?:daisy|sunflower)/)) petals = 14 + Math.floor(rng() * 6);
  if (petals === null && has(/\b(?:tulip|crocus)/)) petals = 6;
  if (petals === null && has(/\b(?:lily|iris|trillium)/)) petals = 6;
  if (petals === null) petals = 5 + Math.floor(rng() * 4);
  petals = clamp(petals, 3, 28);
  note('petals', petals + ' per ring');

  var rings;
  if (has(/\b(?:single(?:-|\s)?layer|one layer|simple bloom)/)) rings = 1;
  else if (has(/\b(?:triple|three layers|many layers|layer upon layer|densely layered)/)) rings = 3;
  else if (has(/\b(?:double|two layers|layered|ruffled rosette|peony|rose-like|full bloom)/)) rings = 2;
  else rings = 1 + (rng() < 0.45 ? 1 : 0);
  if (has(/\b(?:pompom|pom-pom|chrysanthemum)/)) rings = 4;
  rings = clamp(rings, 1, 4);
  if (rings > 1) note('rings', rings + ' layers of petals');

  /* --- petal shape --- */
  var shape = 'rounded';
  if (has(/\b(?:spider|needle|thread|filament|wispy|quill)/)) shape = 'needle';
  else if (has(/\b(?:star-?shaped|starburst|like a star)/)) shape = 'star';
  else if (has(/\b(?:spike|pointed|sharp|tapered|lance)/)) shape = 'pointed';
  else if (has(/\b(?:bell|trumpet|tube|tubular|horn|foxglove)/)) shape = 'bell';
  else if (has(/\b(?:heart-?shaped|heart-?tipped|hearts)/)) shape = 'heart';
  else if (has(/\b(?:cup|bowl|goblet|chalice|tulip)/)) shape = 'cup';
  else if (has(/\b(?:orchid|lipped|slipper)/)) shape = 'orchid';
  else if (has(/\b(?:oval|egg-?shaped|broad petal|wide petal)/)) shape = 'oval';
  note('petal shape', shape === 'needle' ? 'thread-like' : shape);

  /* --- edges --- */
  var edge = 'smooth',
    edgeAmt = 45;
  if (has(/\b(?:frill|ruffl|crinkl|wavy|lace|lacy|crepe)/)) {
    edge = 'frilled';
    edgeAmt = 60;
  } else if (has(/\b(?:serrat|tooth|jagged|saw-?edge|notched edge)/)) {
    edge = 'serrated';
    edgeAmt = 55;
  } else if (has(/\b(?:fring|feather-?edge|shredded|tattered)/)) {
    edge = 'fringed';
    edgeAmt = 65;
  }
  if (edge !== 'smooth') note('edges', edge);

  /* --- posture --- */
  var open = 62,
    curl = -18,
    cupv = 24,
    twist = 0;
  if (shape === 'bell') {
    open = 84;
    curl = 8;
    cupv = 52;
  }
  if (shape === 'cup') {
    open = 74;
    curl = 14;
    cupv = 58;
  }
  if (has(/\b(?:wide open|fully open|flat|splayed|face(?:s|d)? the sun|sun-?facing)/)) {
    open = 32;
    curl = -24;
  }
  if (has(/\b(?:closed|tight|unopened|barely open|shy|furled)/)) {
    open = 88;
    curl = 20;
    cupv = 40;
  }
  if (has(/\b(?:reflex|swept back|curls? back|bent back|recurved|shooting star)/)) {
    curl = -70;
    open = 48;
  }
  if (has(/\bcurl/) && !has(/\bcurls? back/)) {
    curl = 26;
  }
  if (has(/\b(?:droop|weep|nod|hanging|pendulous|bowed)/)) {
    curl = -12;
    open = 96;
    note('posture', 'nodding / drooping');
  }
  if (has(/\b(?:spiral|twist|corkscrew|pinwheel)/)) {
    twist = 34;
    note('petals', 'twisted like a pinwheel');
  }
  if (has(/\b(?:cupped|hollow|holds? (?:rain|dew|water))/)) cupv = 66;

  /* --- finish --- */
  var gloss = 0.2,
    trans = 0.22,
    velvet = 0.0;
  if (has(/\b(?:velvet|suede|matte|soft as|downy|fuzzy petal)/)) {
    velvet = 0.7;
    gloss = 0.05;
    note('finish', 'velvet');
  } else if (has(/\b(?:gloss|waxy|shiny|polished|lacquer|mirror|porcelain)/)) {
    gloss = 0.62;
    note('finish', 'glossy');
  } else if (has(/\b(?:silk|satin|smooth as)/)) {
    gloss = 0.38;
    note('finish', 'satin');
  }
  if (has(/\b(?:translucen|transparen|see-?through|glass|crystal|stained.?glass|paper-?thin|gossamer)/)) {
    trans = 0.75;
    gloss = Math.max(gloss, 0.4);
    note('petals', 'light passes through');
  }
  if (has(/\b(?:iridescen|pearlescen|opalescen|shimmer|mother of pearl)/)) {
    gloss = 0.7;
    note('finish', 'iridescent');
  }

  var glow = has(/\b(?:glow|lumin|bioluminescen|neon|lights? up|radiant|beacon|lantern|starlight|moonlit)/);
  var sparkle = has(/\b(?:sparkl|glitter|twinkl|dusted with (?:star|light)|glints?)/);
  if (glow) note('light', 'it glows');

  /* --- pattern --- */
  var pattern = 'none',
    patAmt = 50;
  if (has(/\b(?:vein|tracer|filigree|threads? of)/)) {
    pattern = 'veins';
    patAmt = 60;
  }
  if (has(/\b(?:spot|speckl|freckl|dotted|dappled|flecked)/)) {
    pattern = 'spots';
    patAmt = 55;
  }
  if (has(/\b(?:strip|streak|banded|ray(?:s|ed)? of colou?r)/)) {
    pattern = 'stripes';
    patAmt = 55;
  }
  if (has(/\b(?:edged (?:in|with)|rimmed|bordered|picotee)/)) {
    pattern = 'edged';
    patAmt = 60;
  }
  if (pattern !== 'none') note('markings', pattern);

  /* --- stem & leaves --- */
  var stemH = 58,
    stemT = 44,
    stemC = 38,
    thorns = false;
  if (
    has(/\b(?:thorn|spine|prickle|barb|briar)/) &&
    !has(/\b(?:thornless|spineless|prickleless|barbless)\b/)
  ) {
    thorns = true;
    note('stem', 'thorned');
  }
  if (has(/\b(?:thick stem|sturdy|stout|woody|trunk)/)) stemT = 72;
  if (has(/\b(?:slender|thin stem|delicate stem|wiry|hair-?thin)/)) stemT = 24;
  if (has(/\b(?:tall|towering|reach(?:es)? (?:the|for)|head-?high|taller than)/)) stemH = 82;
  if (has(/\b(?:short|squat|low|ground-?hugging|creeping|tiny)/)) stemH = 34;
  if (has(/\b(?:straight|upright|rigid|arrow)/)) stemC = 12;
  if (has(/\b(?:curv|arch|bend|wind|twisting stem|snak|vine|climb)/)) stemC = 72;

  var leaves = 2,
    leafShape = 'broad',
    leafSize = 50,
    serrate = false;
  if (has(/\b(?:leafless|no leaves|without leaves|bare stem)/)) {
    leaves = 0;
    note('leaves', 'none');
  } else {
    var lm = /\b(\d+)\s+(?:[a-z]+\s+){0,2}leaves/.exec(text);
    if (lm) leaves = clamp(parseInt(lm[1], 10), 0, 5);
    else
      for (var lw in NUM_WORDS) {
        if (new RegExp('\\b' + lw + '\\s+(?:[a-z]+\\s+){0,2}leaves').test(text)) {
          leaves = clamp(NUM_WORDS[lw], 0, 5);
          break;
        }
      }
    if (has(/\b(?:narrow leaves|grass-?like|blade-?like|strap-?like)/)) leafShape = 'narrow';
    if (has(/\b(?:heart-?shaped leaves|round leaves|broad leaves|large leaves)/)) {
      leafShape = 'heart';
      leafSize = 64;
    }
    if (has(/\b(?:fern|feathery leaves|frond)/)) {
      leafShape = 'lance';
      serrate = true;
    }
    if (has(/\b(?:serrated leaves|toothed leaves|jagged leaves)/)) serrate = true;
    if (has(/\b(?:many leaves|leafy|lush|abundant foliage)/)) leaves = 4;
    note('leaves', leaves ? leaves + ' ' + leafShape : 'none');
  }

  /* --- blooms & size --- */
  var blooms = 1;
  if (has(/\b(?:cluster|bunch|sprays?|several blooms|many blooms|multiple flowers|umbel)/)) blooms = 3;
  else if (has(/\b(?:two blooms|pair of blooms|twin)/)) blooms = 2;
  if (has(/\b(?:single bloom|one flower|solitary|lone)\b/)) blooms = 1;
  if (blooms > 1) note('blooms', blooms + ' on one stem');

  var scale = 1;
  if (has(/\b(?:tiny|miniature|thimble|fingernail|pea-?sized|small as)/)) scale = 0.78;
  else if (has(/\b(?:small|little|modest|palm-?sized)/)) scale = 0.9;
  if (has(/\b(?:large|big as|dinner plate|handspan|saucer)/)) scale = 1.16;
  if (has(/\b(?:giant|huge|enormous|massive|umbrella|colossal)/)) scale = 1.32;

  /* --- centre --- */
  var centerType,
    centerSize = 46;
  if (has(/\b(?:stamen|burst of|whisker|antenna)/)) centerType = 'burst';
  else if (has(/\b(?:ringed|target|bullseye|halo|concentric)/)) centerType = 'rings';
  else if (has(/\b(?:pompom|pom-pom|fluffy centre|fluffy center|tuft|powder puff)/)) centerType = 'pompom';
  else centerType = ['disc', 'burst', 'rings'][Math.floor(rng() * 3)];
  if (has(/\b(?:large (?:center|centre)|wide (?:center|centre)|broad eye)/)) centerSize = 68;
  if (has(/\b(?:small (?:center|centre)|tiny (?:center|centre)|pinprick)/)) centerSize = 28;

  /* --- habitat backdrop --- */
  var hab = String(fields.habitat || '').toLowerCase();
  var habTint = '#8FB08A',
    habName = 'meadow light';
  if (/sea|ocean|river|lake|water|swamp|marsh|pond|reef|tide/.test(hab)) {
    habTint = '#7FA8C9';
    habName = 'water light';
  } else if (/desert|dune|sand|canyon|badland/.test(hab)) {
    habTint = '#D9B87A';
    habName = 'desert light';
  } else if (/volcan|fire|lava|ember|ash|forge/.test(hab)) {
    habTint = '#D08A5E';
    habName = 'ember light';
  } else if (/snow|ice|arctic|frost|glacier|tundra|winter/.test(hab)) {
    habTint = '#A8C4D4';
    habName = 'snow light';
  } else if (/mountain|cliff|rock|cave|stone|crag|peak/.test(hab)) {
    habTint = '#A9AFA5';
    habName = 'stone light';
  } else if (/night|moon|star|shadow|dark|dusk|twilight/.test(hab)) {
    habTint = '#8B8FC0';
    habName = 'moonlight';
  } else if (/forest|wood|jungle|canopy|grove/.test(hab)) {
    habTint = '#7E9E77';
    habName = 'forest light';
  }
  if (hab) note('backdrop', habName);

  var shapeWord = {
    rounded: 'rounded',
    pointed: 'pointed',
    star: 'star-shaped',
    needle: 'thread-like',
    heart: 'heart-tipped',
    bell: 'trumpet',
    cup: 'cupped',
    orchid: 'orchid-lipped',
    oval: 'oval',
  }[shape];
  var colourNote = found.length
    ? found
        .slice(0, 2)
        .map(function (f) {
          return f.word;
        })
        .join(' & ')
    : 'painted';

  return {
    v: 2,
    seed: seed,
    read: read,
    view: { elev: 58 + Math.round(rng() * 8), spin: Math.round(rng() * 360), scale: scale },
    petals: petals,
    rings: rings,
    shape: shape,
    edge: edge,
    edgeAmt: edgeAmt,
    len: 100,
    wide: 100,
    open: open,
    curl: curl,
    cup: cupv,
    twist: twist,
    palette: {
      base: base,
      tip: tip,
      center: ctr,
      leaf: '#5E8250',
      vein: veinCol || shade(base, -0.42),
      spot: spotCol || shade(ctr, -0.25),
    },
    pattern: pattern,
    patAmt: patAmt,
    finish: {
      gloss: Math.round(gloss * 100),
      trans: Math.round(trans * 100),
      velvet: Math.round(velvet * 100),
    },
    glow: glow,
    sparkle: sparkle,
    center: { type: centerType, size: centerSize },
    stem: { height: stemH, thick: stemT, curve: stemC, thorns: thorns },
    leaves: { count: leaves, shape: leafShape, size: leafSize, serrate: serrate },
    blooms: blooms,
    habTint: habTint,
    showLabels: true,
    labels: {
      petals: cap(colourNote + ', ' + shapeWord + ' petals'),
      center: centerType === 'burst' ? 'Stamens' : 'Heart of the bloom',
      leaf: leaves ? (leafShape === 'narrow' ? 'Narrow leaf' : 'Leaf') : 'Stem node',
      stem: cap('Stem — ' + (fields.height ? truncate(fields.height, 26) : 'graceful')),
    },
  };
}

export { interpret };
