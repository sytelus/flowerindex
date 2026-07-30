import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBranch,
  createDefaultWorld,
  createHybrid,
  deriveGenome,
  getWorldInsights,
  normalizeMonths,
  removeFlowerFromState,
} from '../src/domain.js';
import { createDefaultState, normalizeFlower } from '../src/storage.js';

const art = (seed, base, shape = 'rounded') => ({
  v: 2,
  seed,
  shape,
  petals: 8,
  rings: 2,
  view: { scale: 1 },
  leaves: { shape: 'broad' },
  stem: {},
  palette: { base, tip: base, center: '#D6B853', leaf: '#4D7653', vein: '#7B4260' },
});

function parent(id, name, color, shape) {
  return normalizeFlower({
    id,
    plate: id === 'a' ? 1 : 2,
    name,
    colors: color,
    description: `${name} has layered petals.`,
    worldId: 'world-home',
    region: 'Glasswater',
    biome: 'Mist fen',
    bloomMonths: [3, 4],
    ecologyRole: 'Night pollinator refuge',
    pollinators: 'glass moths',
    art: art(id.charCodeAt(0), color, shape),
  });
}

test('month normalization understands names, seasons, and stable ordering', () => {
  assert.deepEqual(normalizeMonths([], 'April through June'), [4, 5, 6]);
  assert.deepEqual(normalizeMonths([], 'November–February'), [1, 2, 11, 12]);
  assert.deepEqual(normalizeMonths([], 'throughout winter'), [1, 2, 12]);
  assert.deepEqual(normalizeMonths([12, 1, 12], ''), [1, 12]);
});

test('genome values are complete and bounded even when imported metadata is partial', () => {
  const genome = deriveGenome({
    name: 'Wild Record',
    genome: { petals: 500, rings: -2, colors: [null, '#112233', '#112233'], adaptations: [' mist ', 4] },
  });
  assert.equal(genome.petals, 28);
  assert.equal(genome.rings, 1);
  assert.deepEqual(genome.colors, ['#112233']);
  assert.deepEqual(genome.adaptations, ['mist']);
});

test('the botanical genome exposes editable visible traits', () => {
  const genome = deriveGenome(parent('a', 'Moonlace', '#768BC4', 'star'));
  assert.equal(genome.petalShape, 'star');
  assert.equal(genome.petals, 8);
  assert.ok(genome.colors.includes('#768BC4'));
});

test('hybrids are deterministic, lineage-aware, and remain editable flowers', () => {
  const first = parent('a', 'Moonlace Bell', '#768BC4', 'star');
  const second = parent('b', 'Ember Rose', '#B35D62', 'cup');
  const left = createHybrid(first, second, { seed: 42, now: '2026-07-30T00:00:00.000Z' });
  const right = createHybrid(first, second, { seed: 42, now: '2026-07-30T00:00:00.000Z' });
  assert.deepEqual(left.art, right.art);
  assert.deepEqual(left.parentIds, ['a', 'b']);
  assert.equal(left.generation, 1);
  assert.equal(left.provenance[0].type, 'cross-pollination');
  assert.match(left.tags.join(' '), /hybrid/);
  const sameLine = createHybrid(
    first,
    { ...first, id: 'c', name: 'Moonlace Copy' },
    { seed: 7, now: '2026-07-30T00:00:00.000Z' },
  );
  assert.equal(sameLine.pollinators, 'glass moths');
  assert.equal(sameLine.bloom, first.bloom);
});

test('branches retain source provenance without mutating the parent', () => {
  const source = parent('a', 'Moonlace Bell', '#768BC4', 'star');
  const branch = createBranch(source, '2026-07-30T00:00:00.000Z');
  assert.deepEqual(branch.parentIds, ['a']);
  assert.equal(branch.generation, 1);
  assert.notEqual(branch.name, source.name);
  assert.equal(source.parentIds.length, 0);
});

test('world insights connect geography, phenology, taxonomy, and ecology', () => {
  const state = createDefaultState();
  state.worlds = [createDefaultWorld()];
  state.flowers = [parent('a', 'Moonlace', '#768BC4', 'star'), parent('b', 'Ember Rose', '#B35D62', 'cup')];
  const insights = getWorldInsights(state, 'world-home');
  assert.equal(insights.flowers.length, 2);
  assert.equal(insights.regions.Glasswater, 2);
  assert.equal(insights.bloomCounts[2].count, 2);
  assert.equal(insights.pollinatorCount, 1);
});

test('world insight keys cannot collide with object prototypes', () => {
  const state = createDefaultState();
  state.flowers = [
    { ...parent('a', 'Moonlace', '#768BC4', 'star'), region: '__proto__', family: 'constructor' },
  ];
  const insights = getWorldInsights(state, 'world-home');
  assert.equal(insights.regions.__proto__, 1);
  assert.equal(insights.families.constructor, 1);
});

test('removing a flower also removes dependent relationships and expedition membership', () => {
  const state = createDefaultState();
  state.flowers = [parent('a', 'Moonlace', '#768BC4', 'star'), parent('b', 'Ember', '#B35D62', 'cup')];
  state.relationships = [
    { id: 'rel-1', fromFlowerId: 'a', toFlowerId: 'b' },
    { id: 'rel-2', fromFlowerId: 'b', toFlowerId: 'a' },
  ];
  state.expeditions = [{ id: 'exp-1', flowerIds: ['a', 'b'] }];
  const next = removeFlowerFromState(state, 'a');
  assert.deepEqual(
    next.flowers.map((item) => item.id),
    ['b'],
  );
  assert.equal(next.relationships.length, 0);
  assert.deepEqual(next.expeditions[0].flowerIds, ['b']);
  assert.equal(state.flowers.length, 2);
});
