import { useCallback, useEffect, useRef, useState } from 'react';

import { uploadDocument } from '@/api/uploads';
import type { DocumentType } from '@/types/company';
import { checkFile, type FileKind } from '@/utils/files';
import { messages } from '@/utils/messages';

type ChosenFile = { name: string; size: number };
type Uploaded = ChosenFile & { status: 'uploaded'; uploadId: string };
/** The problem belongs to the last chosen file. An earlier uploaded file stays. */
export type UploadState = { problem?: ChosenFile & { message: string } } & (
  | { status: 'empty' }
  | (ChosenFile & { status: 'uploading'; percent: number })
  | Uploaded
);

const empty: UploadState = { status: 'empty' };

/** Uploads one file for each document. A new file for the same document replaces the earlier one. */
export function useUploads<Key extends string = DocumentType>(kind: FileKind = 'document') {
  const [states, setStates] = useState<Partial<Record<Key, UploadState>>>({});
  const running = useRef<Partial<Record<Key, AbortController>>>({});
  /** What to go back to when a replacement is cancelled, refused or lost. */
  const uploaded = useRef<Partial<Record<Key, Uploaded>>>({});

  useEffect(() => {
    const controllers = running;
    return () => Object.values<AbortController | undefined>(controllers.current).forEach((controller) => controller?.abort());
  }, []);

  const set = useCallback(
    (type: Key, state: UploadState) => setStates((current) => ({ ...current, [type]: state })),
    [],
  );

  const cancel = useCallback((type: Key) => {
    running.current[type]?.abort();
    delete running.current[type];
    set(type, uploaded.current[type] ?? empty);
  }, [set]);

  /** Resolves to the ID of the upload, or undefined when it did not finish. */
  const choose = useCallback(async (type: Key, file: File) => {
    running.current[type]?.abort();
    const controller = new AbortController();
    running.current[type] = controller;
    const isCurrent = () => running.current[type] === controller && !controller.signal.aborted;
    const chosen = { name: file.name, size: file.size };
    const stop = (message: string) => {
      delete running.current[type];
      set(type, { ...(uploaded.current[type] ?? empty), problem: { ...chosen, message } });
    };

    const problem = await checkFile(file, kind);
    if (!isCurrent()) return undefined;
    if (problem) {
      stop(problem);
      return undefined;
    }
    const result = await uploadDocument(file, {
      signal: controller.signal,
      onProgress: (percent) => {
        if (isCurrent()) set(type, { ...chosen, status: 'uploading', percent });
      },
    });
    if (!isCurrent()) return undefined;
    if (!result.ok) {
      stop(messages.uploadFailed);
      return undefined;
    }
    const { uploadId } = result.data;
    const done: Uploaded = { ...chosen, status: 'uploaded', uploadId };
    uploaded.current[type] = done;
    delete running.current[type];
    set(type, done);
    return uploadId;
  }, [set, kind]);

  /** Forgets every file, such as when the server no longer has them. */
  const clear = useCallback(() => {
    Object.values<AbortController | undefined>(running.current).forEach((controller) =>
      controller?.abort(),
    );
    running.current = {};
    uploaded.current = {};
    setStates({});
  }, []);

  return {
    get: (type: Key): UploadState => states[type] ?? empty,
    hasAny: Object.values<UploadState | undefined>(states).some(
      (state) => state !== undefined && state.status !== 'empty',
    ),
    choose,
    cancel,
    clear,
  };
}
