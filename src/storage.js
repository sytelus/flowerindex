import {
  createDefaultWorld,
  DEFAULT_WORLD_ID,
  deriveGenome,
  deriveTaxonomy,
  normalizeMonths,
} from './domain.js';
import { normalizeArtModel } from './art-model.js';
import { interpret } from './interpreter.js';
import { hashStr } from './utils.js';

const APP_ID = 'the-flower-index';
export const FORMAT_VERSION = 3;
export const DB_KEY = 'flowerindex.v3';
export const LEGACY_DB_KEYS = ['flowerindex.v2', 'flowerindex.v1'];
export const DRAFT_KEY = 'flowerindex.draft.v1';
export const RECOVERY_KEY = 'flowerindex.recovery.v1';
export const MAX_BACKUP_SIZE = 20_000_000;

function backupIsTooLarge(text) {
  return text.length > MAX_BACKUP_SIZE || new TextEncoder().encode(text).byteLength > MAX_BACKUP_SIZE;
}

const TEXT_FIELDS = [
  'name',
  'colors',
  'habitat',
  'lifespan',
  'bloom',
  'height',
  'sun',
  'water',
  'pollinators',
  'description',
  'sci',
  'rarity',
  'fragrance',
  'meaning',
  'magic',
  'origin',
  'care',
  'region',
  'biome',
  'family',
  'genus',
  'ecologyRole',
  'taxonomyNotes',
];

function cleanText(value, maxLength = 20_000) {
  return typeof value === 'string' ? value.slice(0, maxLength) : '';
}

function cleanJson(value, depth = 0) {
  if (depth > 14) return null;
  if (value === null || value === undefined || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') return value.slice(0, 20_000);
  if (Array.isArray(value)) return value.slice(0, 300).map((item) => cleanJson(item, depth + 1));
  if (typeof value !== 'object') return null;

  const output = {};
  for (const [key, item] of Object.entries(value).slice(0, 300)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    output[key.slice(0, 100)] = cleanJson(item, depth + 1);
  }
  return output;
}

function cleanTags(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const tags = [];
  for (const candidate of value) {
    const tag = cleanText(candidate, 40).trim();
    const key = tag.toLocaleLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
    if (tags.length === 12) break;
  }
  return tags;
}

export function createDefaultState() {
  const now = new Date().toISOString();
  return {
    version: FORMAT_VERSION,
    revision: 0,
    updatedAt: now,
    flowers: [],
    worlds: [createDefaultWorld(now)],
    activeWorldId: DEFAULT_WORLD_ID,
    relationships: [],
    expeditions: [],
    publication: { title: 'The Flower Index', subtitle: 'A living field guide', curator: '', notes: '' },
    seenTutorial: false,
    settings: {
      theme: 'system',
      sort: 'plate',
      favoritesOnly: false,
      worldView: 'garden',
    },
  };
}

function cleanIdArray(value, max = 100) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((id) => cleanText(id, 120)).filter(Boolean))].slice(0, max);
}

function normalizeWorld(value, index, now) {
  const fallback = createDefaultWorld(now);
  return {
    id: cleanText(value?.id, 120) || (index === 0 ? DEFAULT_WORLD_ID : `world-import-${index + 1}`),
    name: cleanText(value?.name, 160) || (index === 0 ? fallback.name : `World ${index + 1}`),
    description: cleanText(value?.description),
    climate: cleanText(value?.climate, 500),
    palette: Array.isArray(value?.palette)
      ? value.palette.slice(0, 6).map((color) => cleanText(color, 20))
      : fallback.palette,
    createdAt: cleanText(value?.createdAt, 60) || now,
    updatedAt: cleanText(value?.updatedAt, 60) || now,
  };
}

function normalizeRelationship(value, index, now) {
  return {
    id: cleanText(value?.id, 120) || `rel-import-${index + 1}`,
    worldId: cleanText(value?.worldId, 120) || DEFAULT_WORLD_ID,
    fromFlowerId: cleanText(value?.fromFlowerId, 120),
    toFlowerId: cleanText(value?.toFlowerId, 120),
    type: cleanText(value?.type, 80) || 'supports',
    notes: cleanText(value?.notes, 2000),
    createdAt: cleanText(value?.createdAt, 60) || now,
  };
}

function normalizeExpedition(value, index, now) {
  return {
    id: cleanText(value?.id, 120) || `exp-import-${index + 1}`,
    worldId: cleanText(value?.worldId, 120) || DEFAULT_WORLD_ID,
    name: cleanText(value?.name, 160) || `Expedition ${index + 1}`,
    region: cleanText(value?.region, 160),
    notes: cleanText(value?.notes, 5000),
    status: ['planned', 'active', 'complete'].includes(value?.status) ? value.status : 'planned',
    flowerIds: cleanIdArray(value?.flowerIds, 500),
    createdAt: cleanText(value?.createdAt, 60) || now,
    updatedAt: cleanText(value?.updatedAt, 60) || now,
  };
}

export function normalizeFlower(value, index = 0, now = new Date().toISOString()) {
  if (!value || typeof value !== 'object') throw new Error(`Flower ${index + 1} is not a record.`);
  const flower = {};
  for (const field of TEXT_FIELDS) flower[field] = cleanText(value[field]);

  if (!flower.name || !flower.colors || !flower.description) {
    throw new Error(`Flower ${index + 1} is missing its name, colors, or description.`);
  }

  flower.id = cleanText(value.id, 120) || `fl-import-${index + 1}`;
  flower.plate = Number.isInteger(value.plate) && value.plate > 0 ? value.plate : index + 1;
  flower.favorite = value.favorite === true;
  flower.tags = cleanTags(value.tags);
  flower.worldId = cleanText(value.worldId, 120) || DEFAULT_WORLD_ID;
  flower.bloomMonths = normalizeMonths(value.bloomMonths, flower.bloom);
  flower.parentIds = cleanIdArray(value.parentIds, 8);
  flower.expeditionIds = cleanIdArray(value.expeditionIds, 40);
  flower.generation = Number.isInteger(value.generation) && value.generation >= 0 ? value.generation : 0;
  flower.createdAt = cleanText(value.createdAt, 60) || now;
  flower.updatedAt = cleanText(value.updatedAt, 60) || flower.createdAt;
  const candidateArt = value.art && typeof value.art === 'object' ? cleanJson(value.art) : null;
  const artSeed = Number.isFinite(candidateArt?.seed)
    ? candidateArt.seed
    : hashStr(`${flower.id}|${flower.name}`);
  flower.art = normalizeArtModel(candidateArt, interpret(flower, artSeed));
  flower.genome = deriveGenome({ ...flower, genome: cleanJson(value.genome) });
  flower.provenance = Array.isArray(value.provenance) ? cleanJson(value.provenance).slice(-50) : [];
  const taxonomy = deriveTaxonomy(flower);
  flower.family = flower.family || taxonomy.family;
  flower.genus = flower.genus || taxonomy.genus;
  return flower;
}

function uniqueId(preferred, fallback, used) {
  const base = preferred || fallback;
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) suffix += 1;
  const id = `${base}-${suffix}`;
  used.add(id);
  return id;
}

export function normalizeState(value) {
  const state = createDefaultState();
  if (!value || typeof value !== 'object') return state;

  const now = new Date().toISOString();
  const sourceWorlds =
    Array.isArray(value.worlds) && value.worlds.length ? value.worlds : [createDefaultWorld(now)];
  state.worlds = sourceWorlds.slice(0, 100).map((world, index) => normalizeWorld(world, index, now));
  const usedWorldIds = new Set();
  state.worlds.forEach((world, index) => {
    world.id = uniqueId(world.id, index === 0 ? DEFAULT_WORLD_ID : `world-import-${index + 1}`, usedWorldIds);
  });
  const worldIds = new Set(state.worlds.map((world) => world.id));
  state.activeWorldId = worldIds.has(value.activeWorldId) ? value.activeWorldId : state.worlds[0].id;

  const sourceFlowers = Array.isArray(value.flowers) ? value.flowers : [];
  if (sourceFlowers.length > 10_000) throw new Error('This backup contains too many flowers.');
  state.flowers = sourceFlowers.map((flower, index) => normalizeFlower(flower, index, now));
  const usedFlowerIds = new Set();
  const usedPlates = new Set();
  let nextPlate = 1;
  state.flowers.forEach((flower, index) => {
    flower.id = uniqueId(flower.id, `fl-import-${index + 1}`, usedFlowerIds);
    if (usedPlates.has(flower.plate)) {
      while (usedPlates.has(nextPlate)) nextPlate += 1;
      flower.plate = nextPlate;
    }
    usedPlates.add(flower.plate);
    while (usedPlates.has(nextPlate)) nextPlate += 1;
  });
  state.flowers.forEach((flower) => {
    if (!worldIds.has(flower.worldId)) flower.worldId = state.activeWorldId;
  });
  const flowerById = new Map(state.flowers.map((flower) => [flower.id, flower]));
  state.relationships = (Array.isArray(value.relationships) ? value.relationships : [])
    .slice(0, 20_000)
    .map((relationship, index) => normalizeRelationship(relationship, index, now))
    .filter((relationship) => {
      const from = flowerById.get(relationship.fromFlowerId);
      const to = flowerById.get(relationship.toFlowerId);
      if (!from || !to || from.id === to.id || from.worldId !== to.worldId) return false;
      relationship.worldId = from.worldId;
      return true;
    });
  const usedRelationshipIds = new Set();
  state.relationships.forEach((relationship, index) => {
    relationship.id = uniqueId(relationship.id, `rel-import-${index + 1}`, usedRelationshipIds);
  });
  state.expeditions = (Array.isArray(value.expeditions) ? value.expeditions : [])
    .slice(0, 2_000)
    .map((expedition, index) => normalizeExpedition(expedition, index, now));
  const usedExpeditionIds = new Set();
  state.expeditions.forEach((expedition, index) => {
    expedition.id = uniqueId(expedition.id, `exp-import-${index + 1}`, usedExpeditionIds);
    if (!worldIds.has(expedition.worldId)) expedition.worldId = state.activeWorldId;
    expedition.flowerIds = expedition.flowerIds.filter(
      (flowerId) => flowerById.get(flowerId)?.worldId === expedition.worldId,
    );
  });
  const expeditionById = new Map(state.expeditions.map((expedition) => [expedition.id, expedition]));
  state.flowers.forEach((flower) => {
    const memberships = flower.expeditionIds.filter(
      (expeditionId) => expeditionById.get(expeditionId)?.worldId === flower.worldId,
    );
    state.expeditions.forEach((expedition) => {
      if (expedition.flowerIds.includes(flower.id)) memberships.push(expedition.id);
    });
    flower.expeditionIds = [...new Set(memberships)].slice(0, 40);
    flower.parentIds = flower.parentIds.filter((parentId) => parentId !== flower.id);
  });
  state.publication = {
    title: cleanText(value.publication?.title, 160) || 'The Flower Index',
    subtitle: cleanText(value.publication?.subtitle, 240) || 'A living field guide',
    curator: cleanText(value.publication?.curator, 160),
    notes: cleanText(value.publication?.notes, 5000),
  };
  state.revision = Number.isInteger(value.revision) && value.revision >= 0 ? value.revision : 0;
  state.updatedAt = cleanText(value.updatedAt, 60) || now;
  state.seenTutorial = value.seenTutorial === true;
  state.settings = {
    theme: ['system', 'light', 'dark'].includes(value.settings?.theme) ? value.settings.theme : 'system',
    sort: ['plate', 'name', 'newest', 'oldest'].includes(value.settings?.sort)
      ? value.settings.sort
      : 'plate',
    favoritesOnly: value.settings?.favoritesOnly === true,
    worldView: ['garden', 'atlas', 'calendar', 'lineage', 'ecology', 'expeditions', 'publish'].includes(
      value.settings?.worldView,
    )
      ? value.settings.worldView
      : 'garden',
  };
  return state;
}

export function loadState(storage) {
  try {
    let sourceKey = DB_KEY;
    let raw = storage.getItem(DB_KEY);
    if (!raw) {
      sourceKey = LEGACY_DB_KEYS.find((key) => storage.getItem(key)) || DB_KEY;
      raw = storage.getItem(sourceKey);
    }
    if (!raw) return { state: createDefaultState(), warning: '' };
    const parsed = JSON.parse(raw);
    if (Number(parsed?.version) > FORMAT_VERSION)
      throw new Error('This index was created by a newer version of the app.');
    return {
      state: normalizeState(parsed),
      warning: '',
      migratedFrom: sourceKey === DB_KEY ? '' : sourceKey,
    };
  } catch (error) {
    return {
      state: createDefaultState(),
      warning: `The saved index could not be read. It was left untouched for recovery. ${error.message}`,
    };
  }
}

export function saveState(storage, state, options = {}) {
  const normalized = normalizeState(state);
  const previous = storage.getItem(DB_KEY);
  let previousRevision = -1;
  if (previous) {
    try {
      const parsed = JSON.parse(previous);
      if (Number(parsed?.version) > FORMAT_VERSION) {
        throw new Error('The existing index was created by a newer version of the app.');
      }
      const previousState = normalizeState(parsed);
      previousRevision = previousState.revision;
      storage.setItem(
        RECOVERY_KEY,
        JSON.stringify({ savedAt: new Date().toISOString(), state: previousState }),
      );
    } catch (error) {
      if (!options.replaceUnreadable) {
        throw new Error(`The existing saved index was left untouched. ${error.message}`, { cause: error });
      }
      /* An explicitly confirmed restore may replace an unreadable primary record. */
    }
  }
  normalized.revision = Math.max(normalized.revision, previousRevision) + 1;
  normalized.updatedAt = new Date().toISOString();
  storage.setItem(DB_KEY, JSON.stringify(normalized));
  return normalized;
}

export function loadRecovery(storage) {
  try {
    const raw = storage.getItem(RECOVERY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Number(parsed?.state?.version) > FORMAT_VERSION) return null;
    return { savedAt: cleanText(parsed.savedAt, 60), state: normalizeState(parsed.state) };
  } catch {
    return null;
  }
}

export function serializeBackup(state, exportedAt = new Date().toISOString()) {
  const serialized = JSON.stringify(
    {
      app: APP_ID,
      formatVersion: FORMAT_VERSION,
      exportedAt,
      state: normalizeState(state),
    },
    null,
    2,
  );
  if (backupIsTooLarge(serialized)) {
    throw new Error('This collection is too large for the supported JSON backup format.');
  }
  return serialized;
}

export function parseBackup(text) {
  if (typeof text !== 'string' || backupIsTooLarge(text)) {
    throw new Error('The selected backup is empty or too large.');
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  if (parsed?.app === APP_ID && parsed.state) {
    if (Number(parsed.formatVersion) > FORMAT_VERSION || Number(parsed.state.version) > FORMAT_VERSION) {
      throw new Error(
        'This backup was created by a newer version of The Flower Index. Update the app before restoring it.',
      );
    }
    return normalizeState(parsed.state);
  }
  if (Array.isArray(parsed?.flowers)) {
    if (Number(parsed.version) > FORMAT_VERSION) {
      throw new Error(
        'This backup was created by a newer version of The Flower Index. Update the app before restoring it.',
      );
    }
    return normalizeState(parsed);
  }
  throw new Error('This file is not a Flower Index backup.');
}

export function saveDraft(storage, draft) {
  if (!draft) return;
  const fields = cleanJson(draft.fields || {});
  const candidateArt = draft.art && typeof draft.art === 'object' ? cleanJson(draft.art) : null;
  const artSeed = Number.isFinite(candidateArt?.seed)
    ? candidateArt.seed
    : hashStr(`${draft.id || ''}|${fields.name || ''}`);
  storage.setItem(
    DRAFT_KEY,
    JSON.stringify({
      savedAt: new Date().toISOString(),
      id: cleanText(draft.id, 120),
      plate: Number.isInteger(draft.plate) ? draft.plate : null,
      fields,
      art: candidateArt ? normalizeArtModel(candidateArt, interpret(fields, artSeed)) : null,
    }),
  );
}

export function loadDraft(storage) {
  try {
    const raw = storage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.fields) return null;
    const draft = cleanJson(parsed);
    if (draft.art && typeof draft.art === 'object') {
      const artSeed = Number.isFinite(draft.art.seed)
        ? draft.art.seed
        : hashStr(`${draft.id || ''}|${draft.fields.name || ''}`);
      draft.art = normalizeArtModel(draft.art, interpret(draft.fields, artSeed));
    }
    return draft;
  } catch {
    return null;
  }
}

export function clearDraft(storage) {
  try {
    storage.removeItem(DRAFT_KEY);
    return true;
  } catch {
    return false;
  }
}
