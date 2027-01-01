import type {
  Device,
  DeviceCategory,
  NewSubmission,
  PhotoSource,
  PhotoType,
  StorageSize,
  Submission,
} from '@/types/submission';

export type PhotoSlot = {
  image?: PhotoSource;
  /** Set by the server. The photo stays visible but must be replaced. */
  blurry?: boolean;
  /** Why the last chosen image was not used. */
  rejection?: string;
};

/** Null means not answered yet. */
export type Draft = {
  id: string;
  category: DeviceCategory | null;
  brand: string;
  model: string;
  powersOn: Device['powersOn'] | null;
  storage: StorageSize | null;
  photos: Record<PhotoType, PhotoSlot>;
  noVisibleDamage: boolean;
};

export const photoTypes: readonly PhotoType[] = ['front', 'back', 'sides', 'damage'];

export function createDraft(): Draft {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
    category: null,
    brand: '',
    model: '',
    powersOn: null,
    storage: null,
    photos: { front: {}, back: {}, sides: {}, damage: {} },
    noVisibleDamage: false,
  };
}

/** Starts from the photos that were already sent. */
export function createRetakeDraft({ device, photos, noVisibleDamage }: Submission): Draft {
  const draft = createDraft();
  for (const { type, image } of photos) draft.photos[type] = { image };
  return {
    ...draft,
    category: device.category,
    brand: device.brand ?? '',
    model: device.model ?? '',
    powersOn: device.powersOn,
    storage: device.storage,
    noVisibleDamage: noVisibleDamage ?? false,
  };
}

/** True when a photo was added, replaced or removed. */
export function hasNewPhotos(draft: Draft, { photos }: Submission): boolean {
  return photoTypes.some(
    (type) => draft.photos[type].image !== photos.find((photo) => photo.type === type)?.image,
  );
}

export function hasAnswers(draft: Draft): boolean {
  return (
    draft.category !== null ||
    draft.powersOn !== null ||
    draft.storage !== null ||
    draft.brand.trim() !== '' ||
    draft.model.trim() !== '' ||
    draft.noVisibleDamage ||
    photoTypes.some((type) => draft.photos[type].image !== undefined)
  );
}

/** The model and storage belong to the old type, so they are cleared. */
export function changeCategory(draft: Draft, category: DeviceCategory): Draft {
  if (draft.category === category) return draft;
  return { ...draft, category, model: '', storage: null };
}

export function isSlotComplete(draft: Draft, type: PhotoType): boolean {
  const { image, blurry } = draft.photos[type];
  return (image !== undefined && !blurry) || (type === 'damage' && draft.noVisibleDamage);
}

/** A photo to retake comes before an empty slot. Undefined when every slot is complete. */
export function getNextSlot(draft: Draft): PhotoType | undefined {
  return (
    photoTypes.find((type) => draft.photos[type].blurry) ??
    photoTypes.find((type) => !isSlotComplete(draft, type))
  );
}

/** Null until the required details and every photo slot are complete. */
export function toNewSubmission(draft: Draft): NewSubmission | null {
  const { category, powersOn } = draft;
  if (category === null || powersOn === null || getNextSlot(draft) !== undefined) return null;
  return {
    draftId: draft.id,
    device: {
      category,
      brand: draft.brand.trim() || undefined,
      model: draft.model.trim() || undefined,
      storage: draft.storage ?? 'notSure',
      powersOn,
    },
    photos: photoTypes.flatMap((type) => {
      const { image } = draft.photos[type];
      return image === undefined ? [] : [{ type, image }];
    }),
    noVisibleDamage: draft.noVisibleDamage,
  };
}
