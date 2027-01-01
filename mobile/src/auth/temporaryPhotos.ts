import { Directory, Paths } from 'expo-file-system';

/** Where expo-image-picker and expo-image-manipulator keep their copies, inside the cache. */
const folders = ['ImagePicker', 'ImageManipulator'];

/** Deletes the copies that were made while taking, choosing and resizing photos. */
export function clearTemporaryPhotos(): void {
  for (const folder of folders) {
    try {
      const directory = new Directory(Paths.cache, folder);
      if (directory.exists) directory.delete();
    } catch {
      // The phone's system clears the cache later. Logging out must not fail.
    }
  }
}
