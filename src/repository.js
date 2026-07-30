import { normalizeState } from './storage.js';

const DATABASE_NAME = 'flowerindex';
const DATABASE_VERSION = 1;
const STORE_NAME = 'state';
const PRIMARY_KEY = 'primary';
const writeCoordinators = new WeakMap();

function openDatabase(indexedDBImpl = globalThis.indexedDB) {
  if (!indexedDBImpl) return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (database) => {
      if (settled) {
        database?.close();
        return;
      }
      settled = true;
      resolve(database);
    };
    let request;
    try {
      request = indexedDBImpl.open(DATABASE_NAME, DATABASE_VERSION);
    } catch {
      finish(null);
      return;
    }
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME);
    };
    request.onerror = () => finish(null);
    request.onblocked = () => finish(null);
    request.onsuccess = () => finish(request.result);
  });
}

export async function readRepository(indexedDBImpl) {
  const database = await openDatabase(indexedDBImpl);
  if (!database) return null;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      database.close();
      resolve(value);
    };
    try {
      const transaction = database.transaction(STORE_NAME, 'readonly');
      const request = transaction.objectStore(STORE_NAME).get(PRIMARY_KEY);
      request.onsuccess = () => {
        try {
          finish(request.result ? normalizeState(request.result) : null);
        } catch {
          finish(null);
        }
      };
      request.onerror = () => finish(null);
      transaction.onabort = () => finish(null);
      transaction.onerror = () => finish(null);
    } catch {
      finish(null);
    }
  });
}

async function writeRepository(state, indexedDBImpl) {
  const database = await openDatabase(indexedDBImpl);
  if (!database) return false;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      database.close();
      resolve(value);
    };
    try {
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(normalizeState(state), PRIMARY_KEY);
      transaction.oncomplete = () => finish(true);
      transaction.onerror = () => finish(false);
      transaction.onabort = () => finish(false);
    } catch {
      finish(false);
    }
  });
}

export function persistRepository(state, indexedDBImpl) {
  const implementation = indexedDBImpl || globalThis.indexedDB;
  if (!implementation) return Promise.resolve(false);
  const snapshot = normalizeState(state);
  let coordinator = writeCoordinators.get(implementation);
  if (!coordinator) {
    coordinator = { queue: Promise.resolve(), latestRevision: -1 };
    writeCoordinators.set(implementation, coordinator);
  }
  coordinator.latestRevision = Math.max(coordinator.latestRevision, snapshot.revision);
  // IndexedDB transactions can complete out of order when saves happen quickly.
  // A per-database queue also drops a stale hydration write if a newer save was
  // requested while the startup read was still in flight.
  const writeNewest = () =>
    snapshot.revision < coordinator.latestRevision ? false : writeRepository(snapshot, implementation);
  const operation = coordinator.queue.then(
    () => writeNewest(),
    () => writeNewest(),
  );
  coordinator.queue = operation.then(
    () => undefined,
    () => undefined,
  );
  return operation;
}

export async function hydrateRepository(localState, indexedDBImpl) {
  const stored = await readRepository(indexedDBImpl);
  if (!stored) {
    await persistRepository(localState, indexedDBImpl);
    return null;
  }
  if (stored.revision > (localState.revision || 0)) return stored;
  if (stored.revision < (localState.revision || 0)) await persistRepository(localState, indexedDBImpl);
  return null;
}
