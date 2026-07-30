import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DB_KEY,
  DRAFT_KEY,
  FORMAT_VERSION,
  RECOVERY_KEY,
  clearDraft,
  createDefaultState,
  loadDraft,
  loadState,
  loadRecovery,
  normalizeState,
  parseBackup,
  saveDraft,
  saveState,
  serializeBackup,
} from '../src/storage.js';

class MemoryStorage {
  #values = new Map();
  getItem(key) {
    return this.#values.has(key) ? this.#values.get(key) : null;
  }
  setItem(key, value) {
    this.#values.set(key, String(value));
  }
  removeItem(key) {
    this.#values.delete(key);
  }
}

const flower = {
  id: 'fl-test',
  plate: 3,
  name: 'Moonlace',
  colors: 'silver blue',
  description: 'Six translucent petals with violet tips.',
  tags: ['Moonlit', 'moonlit', 'Alpine'],
  favorite: true,
  art: { v: 2, petals: 6 },
};

test('saved state is normalized and survives a backup round trip', () => {
  const storage = new MemoryStorage();
  const state = createDefaultState();
  state.flowers.push(flower);
  state.settings.theme = 'dark';
  const saved = saveState(storage, state);
  assert.equal(saved.flowers[0].tags.length, 2);
  assert.equal(loadState(storage).state.flowers[0].favorite, true);

  const imported = parseBackup(serializeBackup(saved, '2026-07-30T00:00:00.000Z'));
  assert.equal(imported.flowers[0].name, 'Moonlace');
  assert.equal(imported.settings.theme, 'dark');
  assert.equal(imported.version, FORMAT_VERSION);
  assert.equal(imported.flowers[0].worldId, imported.activeWorldId);
  assert.ok(imported.flowers[0].genome);
});

test('version two records migrate into the default world without losing flowers', () => {
  const storage = new MemoryStorage();
  storage.setItem(
    'flowerindex.v2',
    JSON.stringify({ version: 2, flowers: [flower], settings: { theme: 'light' } }),
  );
  const loaded = loadState(storage);
  assert.equal(loaded.migratedFrom, 'flowerindex.v2');
  assert.equal(loaded.state.flowers[0].name, 'Moonlace');
  assert.equal(loaded.state.flowers[0].worldId, loaded.state.worlds[0].id);
  assert.equal(loaded.state.version, 3);
});

test('saving keeps the previous valid state as a recovery snapshot', () => {
  const storage = new MemoryStorage();
  const first = createDefaultState();
  first.flowers.push(flower);
  const saved = saveState(storage, first);
  saved.flowers[0].name = 'Moonlace Revised';
  saveState(storage, saved);
  assert.ok(storage.getItem(RECOVERY_KEY));
  const recovery = loadRecovery(storage);
  assert.equal(recovery.state.flowers[0].name, 'Moonlace');
});

test('restoring an older backup keeps revisions monotonic', () => {
  const storage = new MemoryStorage();
  const current = createDefaultState();
  current.revision = 12;
  const saved = saveState(storage, current);
  const older = createDefaultState();
  older.revision = 2;
  const restored = saveState(storage, older);
  assert.ok(restored.revision > saved.revision);
});

test('corrupt storage is preserved and reported without crashing', () => {
  const storage = new MemoryStorage();
  storage.setItem(DB_KEY, '{not-json');
  const result = loadState(storage);
  assert.equal(result.state.flowers.length, 0);
  assert.match(result.warning, /left untouched/i);
  assert.equal(storage.getItem(DB_KEY), '{not-json');
  assert.throws(() => saveState(storage, createDefaultState()), /left untouched/i);
  assert.equal(storage.getItem(DB_KEY), '{not-json');

  saveState(storage, createDefaultState(), { replaceUnreadable: true });
  assert.equal(JSON.parse(storage.getItem(DB_KEY)).version, FORMAT_VERSION);
});

test('drafts can be saved, recovered, and cleared', () => {
  const storage = new MemoryStorage();
  saveDraft(storage, { id: null, fields: flower, art: { v: 2 } });
  assert.equal(loadDraft(storage).fields.name, 'Moonlace');
  assert.ok(storage.getItem(DRAFT_KEY));
  clearDraft(storage);
  assert.equal(loadDraft(storage), null);
});

test('storage access failures return safe defaults instead of escaping', () => {
  const blocked = {
    getItem() {
      throw new DOMException('Blocked', 'SecurityError');
    },
    removeItem() {
      throw new DOMException('Blocked', 'SecurityError');
    },
  };
  const loaded = loadState(blocked);
  assert.equal(loaded.state.flowers.length, 0);
  assert.match(loaded.warning, /could not be read/i);
  assert.equal(loadDraft(blocked), null);
  assert.equal(loadRecovery(blocked), null);
  assert.equal(clearDraft(blocked), false);
});

test('invalid and oversized backup shapes are rejected', () => {
  assert.throws(() => parseBackup('not json'), /valid JSON/);
  assert.throws(() => parseBackup(JSON.stringify({ unexpected: true })), /not a Flower Index backup/);
  assert.throws(
    () =>
      parseBackup(
        JSON.stringify({ app: 'the-flower-index', formatVersion: 99, state: { version: 99, flowers: [] } }),
      ),
    /newer version/,
  );
  assert.throws(() => parseBackup(JSON.stringify({ version: 99, flowers: [] })), /newer version/);
});

test('state normalization repairs duplicate identities and dangling references', () => {
  const normalized = normalizeState({
    version: 3,
    worlds: [
      { id: 'world-home', name: 'A' },
      { id: 'world-home', name: 'B' },
    ],
    flowers: [
      { ...flower, id: 'same', plate: 1, worldId: 'world-home', expeditionIds: ['missing'] },
      { ...flower, id: 'same', plate: 1, name: 'Second', worldId: 'world-home' },
    ],
    relationships: [
      { id: 'same-rel', fromFlowerId: 'same', toFlowerId: 'missing' },
      { id: 'same-rel', fromFlowerId: 'same', toFlowerId: 'same' },
    ],
    expeditions: [{ id: 'exp', worldId: 'world-home', name: 'Survey', flowerIds: ['same', 'missing'] }],
  });
  assert.equal(new Set(normalized.worlds.map((item) => item.id)).size, 2);
  assert.equal(new Set(normalized.flowers.map((item) => item.id)).size, 2);
  assert.equal(new Set(normalized.flowers.map((item) => item.plate)).size, 2);
  assert.equal(normalized.relationships.length, 0);
  assert.deepEqual(normalized.expeditions[0].flowerIds, ['same']);
  assert.deepEqual(normalized.flowers[0].expeditionIds, ['exp']);
  assert.ok(normalized.flowers.every((item) => item.art.palette && item.art.labels));
  assert.ok(normalized.flowers.every((item) => item.genome.petalShape));
});

test('newer stored formats are preserved rather than silently downgraded', () => {
  const storage = new MemoryStorage();
  storage.setItem(DB_KEY, JSON.stringify({ version: 99, flowers: [] }));
  storage.setItem(
    RECOVERY_KEY,
    JSON.stringify({ savedAt: '2026-07-30T00:00:00.000Z', state: { version: 99, flowers: [] } }),
  );
  const result = loadState(storage);
  assert.match(result.warning, /newer version/i);
  assert.equal(JSON.parse(storage.getItem(DB_KEY)).version, 99);
  assert.equal(loadRecovery(storage), null);
  assert.throws(() => saveState(storage, createDefaultState()), /left untouched/i);
  assert.equal(JSON.parse(storage.getItem(DB_KEY)).version, 99);
});
