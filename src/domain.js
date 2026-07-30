import { clamp, deepClone, hashStr, hexToRgb, mulberry32, rgbToHex } from './utils.js';

export const DEFAULT_WORLD_ID = 'world-home';

const MONTH_WORDS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

const FAMILY_BY_SHAPE = {
  bell: 'Campanulaceae imaginaria',
  cup: 'Calycaceae imaginaria',
  heart: 'Cordifloraceae',
  needle: 'Filamentaceae',
  orchid: 'Orchidaceae mirabilis',
  pointed: 'Asteraceae phantastica',
  star: 'Astraceae',
};

export function createDefaultWorld(now = new Date().toISOString()) {
  return {
    id: DEFAULT_WORLD_ID,
    name: 'The First Garden',
    description: 'A private world whose living catalog grows with every imagined flower.',
    climate: 'Temperate, with room for impossible weather',
    palette: ['#52705A', '#A34D74', '#C9AC5C'],
    createdAt: now,
    updatedAt: now,
  };
}

export function normalizeMonths(value, bloomText = '') {
  const months = [];
  if (Array.isArray(value)) {
    value.forEach((month) => {
      const numeric = Number(month);
      if (Number.isInteger(numeric) && numeric >= 1 && numeric <= 12 && !months.includes(numeric))
        months.push(numeric);
    });
  }
  if (!months.length && bloomText) {
    const text = String(bloomText).toLocaleLowerCase();
    const monthPattern = MONTH_WORDS.map((month) => `${month}|${month.slice(0, 3)}`).join('|');
    const range = new RegExp(
      `\\b(${monthPattern})\\b\\s*(?:through|thru|to|[-–—])\\s*\\b(${monthPattern})\\b`,
    ).exec(text);
    if (range) {
      const monthNumber = (name) =>
        MONTH_WORDS.findIndex((month) => month === name || month.startsWith(name)) + 1;
      const start = monthNumber(range[1]);
      const end = monthNumber(range[2]);
      // A range may cross the new year, such as "November through February".
      for (let month = start; ; month = month === 12 ? 1 : month + 1) {
        months.push(month);
        if (month === end) break;
      }
    } else {
      MONTH_WORDS.forEach((month, index) => {
        if (new RegExp(`\\b(?:${month}|${month.slice(0, 3)})\\b`).test(text)) months.push(index + 1);
      });
    }
    if (!months.length) {
      if (/spring/.test(text)) months.push(3, 4, 5);
      if (/summer/.test(text)) months.push(6, 7, 8);
      if (/autumn|fall/.test(text)) months.push(9, 10, 11);
      if (/winter/.test(text)) months.push(12, 1, 2);
      if (/all year|year.round|perennial/.test(text))
        months.push(...MONTH_WORDS.map((_, index) => index + 1));
    }
  }
  return [...new Set(months)].sort((a, b) => a - b);
}

export function deriveGenome(flower) {
  const art = flower?.art || {};
  const existing = flower?.genome || {};
  const petalShapes = ['rounded', 'oval', 'pointed', 'star', 'needle', 'heart', 'bell', 'cup', 'orchid'];
  const petalShape = petalShapes.includes(existing.petalShape)
    ? existing.petalShape
    : petalShapes.includes(art.shape)
      ? art.shape
      : 'rounded';
  const cleanList = (values, max) =>
    [
      ...new Set(
        values
          .filter((value) => typeof value === 'string')
          .map((value) => value.trim().slice(0, 120))
          .filter(Boolean),
      ),
    ].slice(0, max);
  return {
    version: 1,
    seed: clamp(
      Number.isFinite(existing.seed)
        ? existing.seed
        : Number.isFinite(art.seed)
          ? art.seed
          : hashStr(flower?.name || 'flower'),
      0,
      0xffffffff,
    ),
    petalShape,
    petals: Math.round(
      clamp(
        Number.isFinite(existing.petals) ? existing.petals : Number.isFinite(art.petals) ? art.petals : 8,
        3,
        28,
      ),
    ),
    rings: Math.round(
      clamp(
        Number.isFinite(existing.rings) ? existing.rings : Number.isFinite(art.rings) ? art.rings : 1,
        1,
        4,
      ),
    ),
    bloomScale: clamp(
      Number.isFinite(existing.bloomScale)
        ? existing.bloomScale
        : Number.isFinite(art.view?.scale)
          ? art.view.scale
          : 1,
      0.6,
      1.6,
    ),
    colors: cleanList(
      Array.isArray(existing.colors) && existing.colors.length
        ? existing.colors
        : [art.palette?.base, art.palette?.tip, art.palette?.center],
      5,
    ),
    leafShape:
      typeof existing.leafShape === 'string'
        ? existing.leafShape.slice(0, 80)
        : typeof art.leaves?.shape === 'string'
          ? art.leaves.shape.slice(0, 80)
          : 'broad',
    adaptations: cleanList(
      Array.isArray(existing.adaptations)
        ? existing.adaptations
        : [
            flower?.biome,
            flower?.ecologyRole,
            art.glow ? 'bioluminescent' : '',
            art.stem?.thorns ? 'thorned' : '',
          ],
      12,
    ),
  };
}

export function deriveTaxonomy(flower) {
  const genome = deriveGenome(flower);
  const family = flower?.family || FAMILY_BY_SHAPE[genome.petalShape] || 'Floraceae imaginaria';
  const cleanName = String(flower?.name || 'Flower')
    .replace(/[^A-Za-z ]+/g, ' ')
    .trim();
  const first = cleanName.split(/\s+/)[0] || 'Flora';
  const genus = flower?.genus || `${first.charAt(0).toUpperCase()}${first.slice(1).toLowerCase()}a`;
  return { family, genus };
}

function blendColor(a, b, amount = 0.5) {
  const left = hexToRgb(a || '#A87891');
  const right = hexToRgb(b || '#81966F');
  return rgbToHex(
    left.r + (right.r - left.r) * amount,
    left.g + (right.g - left.g) * amount,
    left.b + (right.b - left.b) * amount,
  );
}

function inheritArt(left, right, random) {
  const art = deepClone(left || right || {});
  const other = right || left || {};
  const mix = (a, b, min, max) => {
    const base = (Number(a) + Number(b)) / 2;
    return Math.max(
      min,
      Math.min(max, Math.round(base + (random() - 0.5) * Math.max(1, Math.abs(base) * 0.12))),
    );
  };
  art.seed = Math.floor(random() * 0xffffffff);
  art.shape = random() < 0.5 ? left?.shape || other.shape : other.shape || left?.shape;
  art.edge = random() < 0.5 ? left?.edge || other.edge : other.edge || left?.edge;
  art.petals = mix(left?.petals || 8, other.petals || 8, 3, 28);
  art.rings = mix(left?.rings || 1, other.rings || 1, 1, 4);
  art.palette = art.palette || {};
  art.palette.base = blendColor(left?.palette?.base, other.palette?.base, 0.5);
  art.palette.tip = blendColor(left?.palette?.tip, other.palette?.tip, 0.58);
  art.palette.center = blendColor(left?.palette?.center, other.palette?.center, 0.42);
  art.palette.leaf = blendColor(left?.palette?.leaf, other.palette?.leaf, 0.5);
  art.palette.vein = blendColor(left?.palette?.vein, other.palette?.vein, 0.5);
  art.glow = Boolean(left?.glow || other.glow) && random() > 0.25;
  art.sparkle = Boolean(left?.sparkle || other.sparkle) && random() > 0.35;
  art.read = [
    { k: 'lineage', v: 'cultivated from two parent specimens' },
    { k: 'inheritance', v: 'form, color, and adaptations blended locally' },
  ];
  return art;
}

export function createHybrid(parentA, parentB, options = {}) {
  if (!parentA || !parentB || parentA.id === parentB.id)
    throw new Error('Choose two different parent flowers.');
  const now = options.now || new Date().toISOString();
  const seed =
    options.seed ?? hashStr(`${parentA.id}|${parentB.id}|${parentA.updatedAt}|${parentB.updatedAt}`);
  const random = mulberry32(seed);
  const art = inheritArt(parentA.art, parentB.art, random);
  const nameA = parentA.name.split(/\s+/)[0];
  const nameB = parentB.name.split(/\s+/).at(-1);
  const distinctText = (values, separator) =>
    [...new Set(values.filter(Boolean).map((value) => String(value).trim()))].join(separator);
  const flower = {
    name: options.name || `${nameA} ${nameB} Hybrid`,
    colors: `A cultivated blend of ${distinctText([parentA.colors, parentB.colors], ' and ')}`,
    description: `A new branch grown from ${parentA.name} and ${parentB.name}. Its visible traits are inherited from both parent plates, while small seeded variations make this specimen its own.`,
    worldId: options.worldId || parentA.worldId || parentB.worldId || DEFAULT_WORLD_ID,
    region: options.region || parentA.region || parentB.region || '',
    biome: options.biome || parentA.biome || parentB.biome || '',
    habitat: distinctText([parentA.habitat, parentB.habitat], ' and '),
    bloom: distinctText([parentA.bloom, parentB.bloom], ' / '),
    bloomMonths: [...new Set([...(parentA.bloomMonths || []), ...(parentB.bloomMonths || [])])].sort(
      (a, b) => a - b,
    ),
    pollinators: distinctText([parentA.pollinators, parentB.pollinators], ', '),
    family: parentA.family === parentB.family ? parentA.family : 'Cultivaria imaginaria',
    genus: parentA.genus === parentB.genus ? parentA.genus : 'Interflora',
    ecologyRole: parentA.ecologyRole || parentB.ecologyRole || 'Cultivated bridge species',
    rarity: 'Uncommon',
    tags: [...new Set([...(parentA.tags || []), ...(parentB.tags || []), 'hybrid'])].slice(0, 12),
    favorite: false,
    parentIds: [parentA.id, parentB.id],
    generation: Math.max(parentA.generation || 0, parentB.generation || 0) + 1,
    art,
    genome: deriveGenome({
      art,
      biome: options.biome,
      ecologyRole: parentA.ecologyRole || parentB.ecologyRole,
    }),
    provenance: [{ type: 'cross-pollination', at: now, parentIds: [parentA.id, parentB.id], seed }],
    createdAt: now,
    updatedAt: now,
  };
  return flower;
}

export function createBranch(source, now = new Date().toISOString()) {
  const branch = deepClone(source);
  delete branch.id;
  delete branch.plate;
  branch.name = `${source.name} — New Branch`;
  branch.favorite = false;
  branch.parentIds = [source.id];
  branch.generation = (source.generation || 0) + 1;
  branch.createdAt = now;
  branch.updatedAt = now;
  branch.provenance = [
    ...(source.provenance || []),
    { type: 'branch', at: now, parentIds: [source.id] },
  ].slice(-50);
  return branch;
}

export function getWorldInsights(state, worldId = state.activeWorldId) {
  const flowers = state.flowers.filter((flower) => flower.worldId === worldId);
  const countBy = (field) =>
    flowers.reduce((map, flower) => {
      const value = flower[field] || 'Uncharted';
      map[value] = (map[value] || 0) + 1;
      return map;
    }, Object.create(null));
  const bloomCounts = Array.from({ length: 12 }, (_, index) => ({ month: index + 1, count: 0, flowers: [] }));
  flowers.forEach((flower) => {
    normalizeMonths(flower.bloomMonths, flower.bloom).forEach((month) => {
      bloomCounts[month - 1].count += 1;
      bloomCounts[month - 1].flowers.push(flower);
    });
  });
  const pollinatorCount = new Set(
    flowers.flatMap((flower) =>
      String(flower.pollinators || '')
        .split(/,| and /)
        .map((v) => v.trim().toLocaleLowerCase())
        .filter(Boolean),
    ),
  ).size;
  return {
    flowers,
    regions: countBy('region'),
    biomes: countBy('biome'),
    families: countBy('family'),
    roles: countBy('ecologyRole'),
    bloomCounts,
    pollinatorCount,
    uncharted: flowers.filter((flower) => !flower.region || !flower.biome).length,
  };
}

export function removeFlowerFromState(state, flowerId) {
  return {
    ...state,
    flowers: state.flowers.filter((flower) => flower.id !== flowerId),
    relationships: state.relationships.filter(
      (relationship) => relationship.fromFlowerId !== flowerId && relationship.toFlowerId !== flowerId,
    ),
    expeditions: state.expeditions.map((expedition) => ({
      ...expedition,
      flowerIds: expedition.flowerIds.filter((id) => id !== flowerId),
    })),
  };
}

export const MONTH_NAMES = MONTH_WORDS.map((month) => month.charAt(0).toUpperCase() + month.slice(1));
