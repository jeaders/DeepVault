/**
 * Cache persistente (IndexedDB) per la consultazione offline.
 * Conserva i risultati di ricerca e i metadati degli item con TTL e limite FIFO,
 * così l'app resta utilizzabile anche senza rete.
 */

const DB_NAME = "deepvault";
const STORE = "cache";
const VERSION = 1;
const TTL = 7 * 24 * 60 * 60 * 1000; // 7 giorni
const MAX_ENTRIES = 300;

type Entry<T> = { key: string; at: number; value: T };

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "key" });
        store.createIndex("at", "at");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
  return dbPromise;
}

/** Legge una voce valida dalla cache persistente (scartando quelle scadute). */
export async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      req.onsuccess = () => {
        const entry = req.result as Entry<T> | undefined;
        if (!entry) return resolve(undefined);
        if (Date.now() - entry.at > TTL) return resolve(undefined);
        resolve(entry.value);
      };
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

/** Rimuove le voci più vecchie quando la cache supera il limite. */
function prune(store: IDBObjectStore, count: number) {
  let removed = 0;
  const cursor = store.index("at").openCursor();
  cursor.onsuccess = () => {
    const c = cursor.result;
    if (c && removed < count) {
      c.delete();
      removed += 1;
      c.continue();
    }
  };
}

/** Scrive una voce nella cache persistente, potando le più vecchie. */
export async function idbPut<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      store.put({ key, at: Date.now(), value } satisfies Entry<T>);
      const countReq = store.count();
      countReq.onsuccess = () => {
        const over = countReq.result - MAX_ENTRIES;
        if (over > 0) prune(store, over);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}
