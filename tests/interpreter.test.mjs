import test from 'node:test';
import assert from 'node:assert/strict';
import { interpret } from '../src/interpreter.js';

const fields = {
  name: 'Moonlace Bellrose',
  colors: 'silver blue with violet tips and a golden center',
  description:
    'Six pointed petals in two layers with luminous veins, on a thornless curved stem with heart-shaped leaves.',
  height: 'knee high',
  habitat: 'misty mountain cliffs',
  magic: 'it glows at midnight',
  fragrance: '',
};

test('the interpreter is deterministic when a seed is retained', () => {
  assert.deepEqual(interpret(fields, 123456), interpret(fields, 123456));
});

test('explicit flower language affects the generated art', () => {
  const art = interpret(fields, 42);
  assert.equal(art.petals, 6);
  assert.equal(art.rings, 2);
  assert.equal(art.shape, 'pointed');
  assert.equal(art.glow, true);
  assert.equal(art.palette.center, '#CDA53A');
  assert.ok(art.read.some((item) => item.k === 'petals'));
});

test('negated thorn language does not create thorns', () => {
  const flower = {
    name: 'Gentle Bell',
    colors: 'cream',
    description: 'A pale thornless stem supports six rounded petals.',
  };
  const art = interpret(flower, 17);
  assert.equal(art.stem.thorns, false);
  assert.equal(
    art.read.some((item) => item.v === 'thorned'),
    false,
  );
});
