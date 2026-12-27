"use client";

/**
 * Board documents live in IndexedDB: pictures make them far too big for localStorage.
 * Anything saved there earlier is still read.
 */
let database: Promise<IDBDatabase> | null = null;
let sealed: string | null = null;

const open = () =>
  (database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("drawing-workspace", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("boards");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("boards", mode);
    const request = work(transaction.objectStore("boards"));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = transaction.onabort = () => reject(transaction.error);
  });
}

export async function readDocument(key: string): Promise<string | null> {
  const saved = await run<string | undefined>("readonly", (store) => store.get(key));
  return saved ?? localStorage.getItem(key);
}

export async function writeDocument(key: string, value: string): Promise<void> {
  if (key === sealed) return;
  await run("readwrite", (store) => store.put(value, key));
  localStorage.removeItem(key); // the old copy would only take up quota
}

/** Removes a board's data and stops the closing page from writing it back. */
export async function removeDocument(key: string): Promise<void> {
  sealed = key;
  localStorage.removeItem(key);
  await run("readwrite", (store) => store.delete(key));
}
