// Mock only. The database keeps the names of the photos, because their addresses change with every
// build of the app.
import type { SubmissionPhotoLink } from '@/types/adminSubmission';

import type { StoredPhoto } from './database';
import crackedBack from './photos/crackedBack.jpg';
import crackedDamage from './photos/crackedDamage.jpg';
import crackedFront from './photos/crackedFront.jpg';
import crackedSide from './photos/crackedSide.jpg';
import laptop from './photos/laptops1.jpg';
import laptopDark from './photos/laptops2.jpg';
import phoneA12 from './photos/phoneA12.jpg';
import phoneBack from './photos/phoneBack.jpg';
import phoneDamage from './photos/phoneDamage.jpg';
import phoneFront from './photos/phoneFront.jpg';
import phoneLight from './photos/phoneLight.jpg';
import phoneSide from './photos/phoneSide.jpg';
import phoneTeal from './photos/phoneTeal.jpg';

const photos = {
  crackedBack,
  crackedDamage,
  crackedFront,
  crackedSide,
  laptop,
  laptopDark,
  phoneA12,
  phoneBack,
  phoneDamage,
  phoneFront,
  phoneLight,
  phoneSide,
  phoneTeal,
};
export type PhotoId = keyof typeof photos;

export function toPhotoLinks(stored: readonly StoredPhoto[]): SubmissionPhotoLink[] {
  return stored.map(({ type, image }) => ({ type, url: photos[image] }));
}

/** The front, as in the lists. */
export function getMainPhoto(stored: readonly StoredPhoto[]): string {
  const [first] = toPhotoLinks(stored);
  return first?.url ?? '';
}
