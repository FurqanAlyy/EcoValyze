// Mock only. Stands in for the upload. Photos on the phone are deleted when a visit ends and when
// the user logs out, so the "server" keeps its own copy until the system clears the cache.
import { Directory, File, Paths } from 'expo-file-system';

import type { PhotoSource } from '@/types/submission';

let count = 0;

export function uploadPhoto(photo: PhotoSource): PhotoSource {
  if (typeof photo === 'number') return photo;
  try {
    const folder = new Directory(Paths.cache, 'mock-server');
    if (!folder.exists) folder.create();
    const copy = new File(folder, `${Date.now().toString(36)}-${++count}.jpg`);
    new File(photo.uri).copySync(copy);
    return { uri: copy.uri };
  } catch {
    return photo;
  }
}
