import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { hydrateRepository, persistRepository, readRepository } from '../src/repository.js';
import { createDefaultState } from '../src/storage.js';

function stateAtRevision(revision) {
  const state = createDefaultState();
  state.revision = revision;
  state.updatedAt = `2026-07-30T00:00:0${revision}.000Z`;
  return state;
}

test('queued repository writes preserve the newest revision', async () => {
  const indexedDB = new IDBFactory();
  await Promise.all([
    persistRepository(stateAtRevision(1), indexedDB),
    persistRepository(stateAtRevision(2), indexedDB),
    persistRepository(stateAtRevision(3), indexedDB),
  ]);
  assert.equal((await readRepository(indexedDB)).revision, 3);
});

test('hydration selects the newest copy and refreshes an older mirror', async () => {
  const indexedDB = new IDBFactory();
  await persistRepository(stateAtRevision(2), indexedDB);
  assert.equal(await hydrateRepository(stateAtRevision(3), indexedDB), null);
  assert.equal((await readRepository(indexedDB)).revision, 3);

  await persistRepository(stateAtRevision(5), indexedDB);
  const newer = await hydrateRepository(stateAtRevision(4), indexedDB);
  assert.equal(newer.revision, 5);
});

test('a stale hydration write cannot roll back a newer queued save', async () => {
  const indexedDB = new IDBFactory();
  await persistRepository(stateAtRevision(1), indexedDB);
  await persistRepository(stateAtRevision(5), indexedDB);
  assert.equal(await persistRepository(stateAtRevision(4), indexedDB), false);
  assert.equal((await readRepository(indexedDB)).revision, 5);
});
