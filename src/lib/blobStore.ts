/**
 * Local binary storage backed by IndexedDB.
 *
 * This module is the single place that knows where image bytes live. When the
 * backend is introduced, replace the implementations of putBlob / getBlob /
 * deleteBlobs with calls to Cloudflare R2 (via a Worker) and keep the same API.
 */
import type { BlobKind } from "../types";

const DB_NAME = "vtu-image-pipeline";
const STORE = "blobs";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

const keyOf = (id: string, kind: BlobKind) => `${id}:${kind}`;
const KINDS: BlobKind[] = ["original", "processed", "thumb"];

const urlCache = new Map<string, Promise<string | null>>();

export async function putBlob(id: string, kind: BlobKind, blob: Blob): Promise<void> {
  await run("readwrite", (s) => s.put(blob, keyOf(id, kind)));
  // Drop cached URL reference so the next read returns the fresh bytes.
  urlCache.delete(keyOf(id, kind));
}

export async function getBlob(id: string, kind: BlobKind): Promise<Blob | null> {
  const b = await run<Blob | undefined>("readonly", (s) => s.get(keyOf(id, kind)));
  return b ?? null;
}

export async function deleteBlobs(id: string): Promise<void> {
  for (const kind of KINDS) {
    const k = keyOf(id, kind);
    const cached = urlCache.get(k);
    urlCache.delete(k);
    cached?.then((u) => u && URL.revokeObjectURL(u));
    await run("readwrite", (s) => s.delete(k));
  }
}

export async function clearAllBlobs(): Promise<void> {
  urlCache.forEach((p) => p.then((u) => u && URL.revokeObjectURL(u)));
  urlCache.clear();
  await run("readwrite", (s) => s.clear());
}

/** Returns an object URL for rendering in <img>. Cached per id/kind. */
export function getBlobUrl(id: string, kind: BlobKind): Promise<string | null> {
  const k = keyOf(id, kind);
  let p = urlCache.get(k);
  if (!p) {
    p = getBlob(id, kind).then((b) => (b ? URL.createObjectURL(b) : null));
    urlCache.set(k, p);
    p.then((u) => {
      if (!u && urlCache.get(k) === p) urlCache.delete(k);
    });
  }
  return p;
}

export async function downloadBlob(id: string, kind: BlobKind, filename: string): Promise<boolean> {
  const blob = await getBlob(id, kind);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}
