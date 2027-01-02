// Mock implementation. The real one sends the file to the server and reports the progress.
import type { Result } from '@/types/result';
import { checkFile } from '@/utils/files';

import { updateDatabase } from './mock/database';
import { fail, mockDelay, succeed } from './mock/server';

export type UploadError = 'cancelled' | 'notAccepted' | 'network';
type UploadOptions = { signal: AbortSignal; onProgress: (percent: number) => void };

/** Mock only. A file with this name fails halfway, to try that by hand. */
const failingName = 'fail.pdf';

/** Returns the ID of the uploaded file. The server checks the type and size again. */
export async function uploadDocument(
  file: File,
  { signal, onProgress }: UploadOptions,
): Promise<Result<{ uploadId: string }, UploadError>> {
  if (await checkFile(file)) return fail('notAccepted');
  for (let percent = 0; percent < 100; percent += 4) {
    if (signal.aborted) return fail('cancelled');
    if (percent > 50 && file.name.toLowerCase() === failingName) return fail('network');
    onProgress(percent);
    await mockDelay(100);
  }
  if (signal.aborted) return fail('cancelled');
  const uploadId = crypto.randomUUID();
  const { name, type, size } = file;
  await updateDatabase((database) => {
    database.uploads.push({ id: uploadId, file: { name, type, size } });
    // Uploads of forms that were never sent do not pile up.
    database.uploads = database.uploads.slice(-50);
  });
  return succeed({ uploadId });
}
