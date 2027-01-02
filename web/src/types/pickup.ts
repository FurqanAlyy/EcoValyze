// The same as mobile/src/types/pickup.ts. Both must stay the same: change them together.
import type { IsoDate, PickupWindow } from './submission';

/** The areas on the admin heatmap. The agent route and the heatmap group pickups by them. */
export const lahoreAreas = [
  'Cantt',
  'DHA',
  'Faisal Town',
  'Garden Town',
  'Green Town',
  'Gulberg',
  'Ichhra',
  'Iqbal Town',
  'Johar Town',
  'Model Town',
  'Mughalpura',
  'Sabzazar',
  'Samanabad',
  'Shahdara',
  'Township',
  'Walled City',
  'Walton',
  'Wapda Town',
] as const;

export type Coordinates = { latitude: number; longitude: number };

export type LahoreArea = (typeof lahoreAreas)[number];

export function isLahoreArea(value: string): value is LahoreArea {
  return lahoreAreas.some((area) => area === value);
}

/** The server lists only times that can still be booked. */
export type PickupDay = { date: IsoDate; windows: PickupWindow[] };

/** What is already known about the customer. A new user has no address or area yet. */
export type SavedContact = { address: string; area: LahoreArea | null; phone: string };

export type PickupRequest = {
  address: string;
  area: LahoreArea;
  phone: string;
  date: IsoDate;
  timeWindow: PickupWindow;
};
