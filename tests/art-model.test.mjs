import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeArtModel } from '../src/art-model.js';
import { interpret } from '../src/interpreter.js';

const fields = {
  name: 'Glassfern',
  colors: 'teal and pearl',
  description: 'Eight star petals surround a warm center.',
};

test('partial imported art is completed without losing valid choices', () => {
  const art = normalizeArtModel({ v: 2, petals: 12, palette: { base: '#123456' } }, interpret(fields, 11));
  assert.equal(art.petals, 12);
  assert.equal(art.palette.base, '#123456');
  assert.match(art.palette.tip, /^#[0-9A-F]{6}$/);
  assert.ok(art.view);
  assert.ok(art.labels.stem);
});

test('hostile illustration values are bounded to renderer-safe values', () => {
  const art = normalizeArtModel({
    seed: Number.POSITIVE_INFINITY,
    petals: 1_000_000,
    rings: Number.NaN,
    shape: '__proto__',
    palette: { base: 'url(javascript:bad)', center: '#abcdef' },
    finish: null,
    stem: { height: -500, thorns: 'yes' },
    leaves: { count: 900, shape: 'unknown' },
    read: [{ k: 'x'.repeat(200), v: 'y'.repeat(500) }, null, { k: '', v: 'ignored' }],
  });

  assert.equal(art.petals, 28);
  assert.equal(art.rings, 1);
  assert.equal(art.shape, 'rounded');
  assert.equal(art.palette.base, '#D06A8C');
  assert.equal(art.palette.center, '#ABCDEF');
  assert.equal(art.stem.height, 20);
  assert.equal(art.stem.thorns, false);
  assert.equal(art.leaves.count, 5);
  assert.equal(art.read.length, 1);
  assert.equal(art.read[0].k.length, 80);
  assert.equal(art.read[0].v.length, 240);
});
