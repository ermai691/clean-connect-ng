const DRAFT_KEY = "cc_quote_draft";
const DB_NAME = "cc-quote-draft";
const STORE = "photos";

export type QuoteDraft = {
  idempotencyKey: string;
  serviceId: string;
  name: string;
  phone: string;
  email: string;
  street: string;
  city: string;
  state: string;
  details: Record<string, string>;
  description: string;
  notes: string;
  prefDate: string;
  prefTime: string;
};

export function readQuoteDraft(): QuoteDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuoteDraft;
    if (!parsed?.serviceId || !parsed.idempotencyKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveQuoteDraft(draft: QuoteDraft) {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export function clearQuoteDraft() {
  sessionStorage.removeItem(DRAFT_KEY);
  void clearQuotePhotos();
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveQuotePhotos(files: File[]) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    store.clear();
    files.forEach((file, index) => {
      store.put({ name: file.name, type: file.type, blob: file }, String(index));
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadQuotePhotos(): Promise<File[]> {
  const db = await openDb();
  const rows = await new Promise<{ name: string; type: string; blob: Blob }[]>(
    (resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result ?? []);
      request.onerror = () => reject(request.error);
    },
  );
  db.close();
  return rows.map((row) => new File([row.blob], row.name, { type: row.type || row.blob.type }));
}

async function clearQuotePhotos() {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export function newIdempotencyKey() {
  return crypto.randomUUID();
}
