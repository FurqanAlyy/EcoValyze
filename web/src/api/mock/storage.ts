// Mock only. Keeps the database in IndexedDB. Its transactions are atomic in all tabs together.
// Local storage is not: a change reaches another tab a moment late, so two companies could both win.
const databaseName = 'ecovalyze.demo';
const storeName = 'data';
/** Change the number when the shape changes. The sample data is then made again. */
const key = 'v6';
const channelName = 'ecovalyze.demo.changes';

let connection: Promise<IDBDatabase> | undefined;
function connect(): Promise<IDBDatabase> {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(toError(request.error));
  });
  return connection;
}

/** Undefined when nothing was saved yet. */
export async function load(): Promise<unknown> {
  const database = await connect();
  return new Promise((resolve, reject) => {
    const request = database.transaction(storeName).objectStore(storeName).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(toError(request.error));
  });
}

/** Reads and saves in one transaction. Another tab waits until it is finished. */
export async function change<Answer>(
  update: (saved: unknown) => { next: unknown; answer: Answer },
): Promise<Answer> {
  const database = await connect();
  const answer = await new Promise<Answer>((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.get(key);
    request.onsuccess = () => {
      try {
        const result = update(request.result);
        // What an earlier version of this app left.
        if (request.result === undefined) store.clear();
        store.put(result.next, key);
        // Only when it is really saved.
        transaction.oncomplete = () => resolve(result.answer);
      } catch (error) {
        transaction.abort();
        reject(toError(error));
      }
    };
    transaction.onerror = () => reject(toError(transaction.error));
  });
  channel.postMessage('changed');
  return answer;
}

// Left by an earlier version of this app.
localStorage.removeItem('ecovalyze.demo.v1');

const channel = new BroadcastChannel(channelName);

/** Calls the listener after a change in another tab. */
export function watchOtherTabs(listener: () => void): () => void {
  channel.addEventListener('message', listener);
  return () => channel.removeEventListener('message', listener);
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error('The demo data could not be saved.');
}
