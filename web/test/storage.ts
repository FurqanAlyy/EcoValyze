// Instead of src/api/mock/storage.ts, because jsdom has no IndexedDB. The real one is tried in Chrome.
import type { Database } from '@/api/mock/database';

let saved: unknown;
const listeners = new Set<() => void>();

/** As when it is really saved: changing what was read does not change what is saved. */
const copy = (value: unknown): unknown =>
  value === undefined ? undefined : JSON.parse(JSON.stringify(value));

export const load = (): Promise<unknown> => Promise.resolve(copy(saved));

export async function change<Answer>(
  update: (current: unknown) => { next: unknown; answer: Answer },
): Promise<Answer> {
  await Promise.resolve();
  const { next, answer } = update(copy(saved));
  saved = copy(next);
  return answer;
}

export function watchOtherTabs(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** What is saved now. The app must have used the database first. */
export function readSaved(): Database {
  return copy(saved) as Database;
}

export function setSaved(value: unknown): void {
  saved = value;
}

/** What this tab notices when another one saved something. */
export function saveInOtherTab(value: unknown): void {
  saved = value;
  listeners.forEach((listener) => listener());
}
