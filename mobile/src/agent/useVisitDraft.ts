import { useCallback, useEffect, useRef, useState } from 'react';

import { photoMessages, recoverPhoto, takePhoto, type PickedPhoto } from '@/sell/photos';
import type { CheckAnswer, CheckId, InspectionInput } from '@/types/verification';

import {
  keepVisitPhoto,
  readVisitDraft,
  saveVisitDraft,
  type VisitDraft,
  type VisitKey,
} from './visitDraft';

export const maxVisitPhotos = 4;
export type PhotoProblem = { kind: 'denied' } | { kind: 'rejected'; message: string };

/** The answers, photos and texts of one visit. Every change is saved on the phone at once. */
export function useVisitDraft({ id, date }: VisitKey) {
  const [draft, setDraft] = useState(() => readVisitDraft({ id, date }));
  const [takingPhoto, setTakingPhoto] = useState(false);
  const [photoProblem, setPhotoProblem] = useState<PhotoProblem>();
  const isTaking = useRef(false);

  useEffect(() => {
    saveVisitDraft({ id, date }, draft);
  }, [id, date, draft]);

  const addPhoto = useCallback(
    (result: PickedPhoto) => {
      if (result.status === 'ready') {
        const photo = keepVisitPhoto({ id, date }, result.uri);
        setDraft((current) => ({
          ...current,
          photos: [...current.photos, photo].slice(0, maxVisitPhotos),
        }));
      } else if (result.status === 'denied') setPhotoProblem({ kind: 'denied' });
      else if (result.status === 'rejected') {
        // The agent cannot use the gallery.
        const isCamera = result.message === photoMessages.noCamera;
        setPhotoProblem({
          kind: 'rejected',
          message: isCamera ? 'We could not open the camera. Try again.' : result.message,
        });
      }
    },
    [id, date],
  );

  useEffect(() => {
    let active = true;
    recoverPhoto().then((result) => {
      if (active && result.status === 'ready') addPhoto(result);
    });
    return () => {
      active = false;
    };
  }, [addPhoto]);

  /** A new photo from the camera, never from the gallery. */
  async function openCamera() {
    if (isTaking.current) return;
    isTaking.current = true;
    setTakingPhoto(true);
    setPhotoProblem(undefined);
    addPhoto(await takePhoto());
    isTaking.current = false;
    setTakingPhoto(false);
  }

  const setAnswer = (check: CheckId, answer: CheckAnswer) =>
    setDraft((current) => ({ ...current, answers: { ...current.answers, [check]: answer } }));
  const setText = (field: 'notes' | 'reason') => (text: string) =>
    setDraft((current) => ({ ...current, [field]: text }));

  return {
    draft,
    setAnswer,
    setNotes: setText('notes'),
    setReason: setText('reason'),
    openCamera,
    takingPhoto,
    photoProblem,
    removePhoto: (name: string) =>
      setDraft((current) => ({
        ...current,
        photos: current.photos.filter((photo) => photo.name !== name),
      })),
  };
}

export type VisitDraftState = ReturnType<typeof useVisitDraft>;

export function toInspectionInput({ answers, photos, notes }: VisitDraft): InspectionInput {
  return { answers, photos: photos.map(({ uri }) => ({ uri })), notes };
}
