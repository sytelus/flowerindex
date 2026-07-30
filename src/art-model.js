import { clamp } from './utils.js';

const DEFAULT_ART = {
  v: 2,
  seed: 1,
  read: [],
  view: { elev: 62, spin: 0, scale: 1 },
  petals: 8,
  rings: 1,
  shape: 'rounded',
  edge: 'smooth',
  edgeAmt: 45,
  len: 100,
  wide: 100,
  open: 62,
  curl: -18,
  cup: 24,
  twist: 0,
  palette: {
    base: '#D06A8C',
    tip: '#EFAF87',
    center: '#D8AB4B',
    leaf: '#5E8250',
    vein: '#7A4058',
    spot: '#9B6A38',
  },
  pattern: 'none',
  patAmt: 50,
  finish: { gloss: 20, trans: 22, velvet: 0 },
  glow: false,
  sparkle: false,
  center: { type: 'disc', size: 46 },
  stem: { height: 58, thick: 44, curve: 38, thorns: false },
  leaves: { count: 2, shape: 'broad', size: 50, serrate: false },
  blooms: 1,
  habTint: '#8FB08A',
  showLabels: true,
  labels: {
    petals: 'Rounded petals',
    center: 'Heart of the bloom',
    leaf: 'Leaf',
    stem: 'Graceful stem',
  },
};

const PETAL_SHAPES = ['rounded', 'oval', 'pointed', 'star', 'needle', 'heart', 'bell', 'cup', 'orchid'];
const EDGES = ['smooth', 'frilled', 'serrated', 'fringed'];
const PATTERNS = ['none', 'veins', 'spots', 'stripes', 'edged'];
const CENTER_TYPES = ['disc', 'burst', 'rings', 'pompom'];
const LEAF_SHAPES = ['broad', 'narrow', 'heart', 'lance'];

function object(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function number(value, fallback, min, max, integer = false) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  const bounded = clamp(numeric, min, max);
  return integer ? Math.round(bounded) : bounded;
}

function choice(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

function color(value, fallback) {
  return /^#[0-9a-f]{6}$/i.test(String(value || '')) ? String(value).toUpperCase() : fallback;
}

function text(value, fallback = '', maxLength = 160) {
  return typeof value === 'string' ? value.slice(0, maxLength) : fallback;
}

function boolean(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

function normalizeRead(value, fallback) {
  const source = Array.isArray(value) ? value : fallback;
  if (!Array.isArray(source)) return [];
  return source.slice(0, 24).flatMap((entry) => {
    const record = object(entry);
    const key = text(record.k, '', 80).trim();
    const description = text(record.v, '', 240).trim();
    return key && description ? [{ k: key, v: description }] : [];
  });
}

/**
 * Converts imported or persisted illustration data into the renderer's complete,
 * bounded v2 model. Rendering code may therefore treat every nested field as
 * present without trusting arbitrary JSON from a backup.
 */
export function normalizeArtModel(candidate, fallback = DEFAULT_ART) {
  const source = object(candidate);
  const base = object(fallback);
  const sourceView = object(source.view);
  const baseView = object(base.view);
  const sourcePalette = object(source.palette);
  const basePalette = object(base.palette);
  const sourceFinish = object(source.finish);
  const baseFinish = object(base.finish);
  const sourceCenter = object(source.center);
  const baseCenter = object(base.center);
  const sourceStem = object(source.stem);
  const baseStem = object(base.stem);
  const sourceLeaves = object(source.leaves);
  const baseLeaves = object(base.leaves);
  const sourceLabels = object(source.labels);
  const baseLabels = object(base.labels);

  return {
    v: 2,
    seed: number(source.seed, number(base.seed, DEFAULT_ART.seed, 0, 0xffffffff, true), 0, 0xffffffff, true),
    read: normalizeRead(source.read, base.read),
    view: {
      elev: number(sourceView.elev, number(baseView.elev, DEFAULT_ART.view.elev, 15, 90), 15, 90),
      spin: number(sourceView.spin, number(baseView.spin, DEFAULT_ART.view.spin, 0, 360), 0, 360),
      scale: number(sourceView.scale, number(baseView.scale, DEFAULT_ART.view.scale, 0.6, 1.6), 0.6, 1.6),
    },
    petals: number(source.petals, number(base.petals, DEFAULT_ART.petals, 3, 28, true), 3, 28, true),
    rings: number(source.rings, number(base.rings, DEFAULT_ART.rings, 1, 4, true), 1, 4, true),
    shape: choice(source.shape, PETAL_SHAPES, choice(base.shape, PETAL_SHAPES, DEFAULT_ART.shape)),
    edge: choice(source.edge, EDGES, choice(base.edge, EDGES, DEFAULT_ART.edge)),
    edgeAmt: number(source.edgeAmt, number(base.edgeAmt, DEFAULT_ART.edgeAmt, 0, 100), 0, 100),
    len: number(source.len, number(base.len, DEFAULT_ART.len, 50, 170), 50, 170),
    wide: number(source.wide, number(base.wide, DEFAULT_ART.wide, 40, 200), 40, 200),
    open: number(source.open, number(base.open, DEFAULT_ART.open, 0, 100), 0, 100),
    curl: number(source.curl, number(base.curl, DEFAULT_ART.curl, -100, 100), -100, 100),
    cup: number(source.cup, number(base.cup, DEFAULT_ART.cup, 0, 100), 0, 100),
    twist: number(source.twist, number(base.twist, DEFAULT_ART.twist, -90, 90), -90, 90),
    palette: {
      base: color(sourcePalette.base, color(basePalette.base, DEFAULT_ART.palette.base)),
      tip: color(sourcePalette.tip, color(basePalette.tip, DEFAULT_ART.palette.tip)),
      center: color(sourcePalette.center, color(basePalette.center, DEFAULT_ART.palette.center)),
      leaf: color(sourcePalette.leaf, color(basePalette.leaf, DEFAULT_ART.palette.leaf)),
      vein: color(sourcePalette.vein, color(basePalette.vein, DEFAULT_ART.palette.vein)),
      spot: color(sourcePalette.spot, color(basePalette.spot, DEFAULT_ART.palette.spot)),
    },
    pattern: choice(source.pattern, PATTERNS, choice(base.pattern, PATTERNS, DEFAULT_ART.pattern)),
    patAmt: number(source.patAmt, number(base.patAmt, DEFAULT_ART.patAmt, 0, 100), 0, 100),
    finish: {
      gloss: number(sourceFinish.gloss, number(baseFinish.gloss, DEFAULT_ART.finish.gloss, 0, 100), 0, 100),
      trans: number(sourceFinish.trans, number(baseFinish.trans, DEFAULT_ART.finish.trans, 0, 100), 0, 100),
      velvet: number(
        sourceFinish.velvet,
        number(baseFinish.velvet, DEFAULT_ART.finish.velvet, 0, 100),
        0,
        100,
      ),
    },
    glow: boolean(source.glow, boolean(base.glow, DEFAULT_ART.glow)),
    sparkle: boolean(source.sparkle, boolean(base.sparkle, DEFAULT_ART.sparkle)),
    center: {
      type: choice(
        sourceCenter.type,
        CENTER_TYPES,
        choice(baseCenter.type, CENTER_TYPES, DEFAULT_ART.center.type),
      ),
      size: number(sourceCenter.size, number(baseCenter.size, DEFAULT_ART.center.size, 20, 80), 20, 80),
    },
    stem: {
      height: number(sourceStem.height, number(baseStem.height, DEFAULT_ART.stem.height, 20, 100), 20, 100),
      thick: number(sourceStem.thick, number(baseStem.thick, DEFAULT_ART.stem.thick, 10, 100), 10, 100),
      curve: number(sourceStem.curve, number(baseStem.curve, DEFAULT_ART.stem.curve, 0, 100), 0, 100),
      thorns: boolean(sourceStem.thorns, boolean(baseStem.thorns, DEFAULT_ART.stem.thorns)),
    },
    leaves: {
      count: number(
        sourceLeaves.count,
        number(baseLeaves.count, DEFAULT_ART.leaves.count, 0, 5, true),
        0,
        5,
        true,
      ),
      shape: choice(
        sourceLeaves.shape,
        LEAF_SHAPES,
        choice(baseLeaves.shape, LEAF_SHAPES, DEFAULT_ART.leaves.shape),
      ),
      size: number(sourceLeaves.size, number(baseLeaves.size, DEFAULT_ART.leaves.size, 20, 100), 20, 100),
      serrate: boolean(sourceLeaves.serrate, boolean(baseLeaves.serrate, DEFAULT_ART.leaves.serrate)),
    },
    blooms: number(source.blooms, number(base.blooms, DEFAULT_ART.blooms, 1, 3, true), 1, 3, true),
    habTint: color(source.habTint, color(base.habTint, DEFAULT_ART.habTint)),
    showLabels: boolean(source.showLabels, boolean(base.showLabels, DEFAULT_ART.showLabels)),
    labels: {
      petals: text(sourceLabels.petals, text(baseLabels.petals, DEFAULT_ART.labels.petals)),
      center: text(sourceLabels.center, text(baseLabels.center, DEFAULT_ART.labels.center)),
      leaf: text(sourceLabels.leaf, text(baseLabels.leaf, DEFAULT_ART.labels.leaf)),
      stem: text(sourceLabels.stem, text(baseLabels.stem, DEFAULT_ART.labels.stem)),
    },
  };
}
