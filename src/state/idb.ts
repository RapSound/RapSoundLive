const DB = "rapsound-studio";
let dbp: Promise<IDBDatabase> | null = null;

function open() {
  return (dbp ??= new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore("kv");
      r.result.createObjectStore("assets");
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }));
}

async function run<T>(store: "kv" | "assets", mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result as T);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const kvGet = <T>(key: string) => run<T | undefined>("kv", "readonly", (s) => s.get(key));
export const kvSet = (key: string, value: unknown) => run<void>("kv", "readwrite", (s) => s.put(value, key));
export const kvDel = (key: string) => run<void>("kv", "readwrite", (s) => s.delete(key));
export const assetGet = (key: string) => run<Blob | undefined>("assets", "readonly", (s) => s.get(key));
export const assetPut = (key: string, blob: Blob) => run<void>("assets", "readwrite", (s) => s.put(blob, key));
export const assetKeys = () => run<string[]>("assets", "readonly", (s) => s.getAllKeys());
