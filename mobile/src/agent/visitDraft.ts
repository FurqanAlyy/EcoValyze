import { Directory, File, Paths } from 'expo-file-system';

import type { CheckAnswers } from '@/types/verification';

/** What the agent entered so far. It is saved on the phone until the visit ends or a log out. */
export type VisitDraft = {
  /** The same for every attempt to send one revised offer. */
  requestId: string;
  answers: CheckAnswers;
  photos: { name: string; uri: string }[];
  notes: string;
  reason: string;
};

/** The folder is inside the app's own storage, which other apps cannot read. */
const root = () => new Directory(Paths.document, 'visit-drafts');
/** A draft belongs to one day, because the same device can have another visit later. */
const getFolder = (visit: VisitKey) => new Directory(root(), `${visit.date}_${visit.id}`);
const fileName = 'draft.json';

export type VisitKey = { id: string; date: string };

const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

export function createVisitDraft(): VisitDraft {
  return { requestId: createId(), answers: {}, photos: [], notes: '', reason: '' };
}

/** Only the names of the photos are saved, because the folder's address can change on iOS. */
export function readVisitDraft(visit: VisitKey): VisitDraft {
  try {
    const folder = getFolder(visit);
    const file = new File(folder, fileName);
    if (!file.exists) return createVisitDraft();
    const saved: unknown = JSON.parse(file.textSync());
    if (!isSavedDraft(saved)) return createVisitDraft();
    const photos = saved.photos
      .map((name) => ({ name, file: new File(folder, name) }))
      .filter((photo) => photo.file.exists)
      .map((photo) => ({ name: photo.name, uri: photo.file.uri }));
    return { ...saved, photos };
  } catch {
    return createVisitDraft();
  }
}

/** If the phone has no space, the draft still works until the app closes. */
export function saveVisitDraft(visit: VisitKey, draft: VisitDraft): void {
  try {
    const folder = openFolder(visit);
    const photos = draft.photos.map(({ name }) => name);
    new File(folder, fileName).writeSync(JSON.stringify({ ...draft, photos }));
  } catch {
    // Nothing to do. The agent can continue.
  }
}

/** Copies a photo out of the cache, which the phone may clear at any time. */
export function keepVisitPhoto(visit: VisitKey, uri: string): VisitDraft['photos'][number] {
  const name = `${createId()}.jpg`;
  try {
    const copy = new File(openFolder(visit), name);
    new File(uri).copySync(copy);
    return { name, uri: copy.uri };
  } catch {
    return { name, uri };
  }
}

export function deleteVisitDraft(visit: VisitKey): void {
  remove(() => getFolder(visit));
}

/** The next person who uses the phone must not find them. */
export function clearVisitDrafts(): void {
  remove(root);
}

function openFolder(visit: VisitKey): Directory {
  const folder = getFolder(visit);
  if (!folder.exists) folder.create({ intermediates: true });
  return folder;
}

function remove(find: () => Directory): void {
  try {
    const folder = find();
    if (folder.exists) folder.delete();
  } catch {
    // Logging out and closing a visit must not fail.
  }
}

type SavedDraft = Omit<VisitDraft, 'photos'> & { photos: string[] };

function isSavedDraft(value: unknown): value is SavedDraft {
  if (typeof value !== 'object' || value === null) return false;
  const draft = value as Partial<Record<keyof SavedDraft, unknown>>;
  return (
    typeof draft.requestId === 'string' &&
    typeof draft.notes === 'string' &&
    typeof draft.reason === 'string' &&
    typeof draft.answers === 'object' &&
    draft.answers !== null &&
    Array.isArray(draft.photos) &&
    draft.photos.every((name) => typeof name === 'string')
  );
}
