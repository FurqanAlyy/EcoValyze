// Mock only. Today's visits for the first agent, from the design. They are normal submissions of
// other customers, so the customer and the agent always see the same one.
import type { LahoreArea } from '@/types/pickup';
import type { Device, PhotoSource, PickupWindow, Pkr, Submission } from '@/types/submission';
import { toIsoDate } from '@/utils/pakistanTime';

import {
  activeSubmission,
  createAssessment,
  createOffer,
  hoursFrom,
  minutesAgo,
} from './builders';
import { locate } from './locations';

type Visit = {
  number: number;
  device: Device;
  /** A sample photo of the same kind of device, not always the same model. */
  photos: PhotoSource[];
  amount: Pkr;
  timeWindow: PickupWindow;
  address: string;
  area: LahoreArea;
  phone: string;
  collected?: boolean;
  damage?: string;
};

const visits: Record<string, Visit> = {
  'mock-visit-1': {
    number: 20501,
    device: {
      category: 'laptop',
      brand: 'Dell',
      model: 'Latitude 5400',
      storage: '256 GB',
      powersOn: 'yes',
    },
    photos: [require('./photos/dell-inspiron-15.jpg')],
    amount: 4700,
    timeWindow: '11 am–1 pm',
    address: 'House 11, Block C',
    area: 'Model Town',
    phone: '03110000000',
    collected: true,
    damage: 'Worn keyboard',
  },
  'mock-visit-2': {
    number: 20502,
    device: {
      category: 'smartphone',
      brand: 'Infinix',
      model: 'Note 8',
      storage: '128 GB',
      powersOn: 'no',
    },
    photos: [require('./photos/infinix-hot-10.jpg')],
    amount: 950,
    timeWindow: '11 am–1 pm',
    address: 'Flat 6, Ahmed Block',
    area: 'Garden Town',
    phone: '03120000000',
    collected: true,
    damage: 'Cracked screen',
  },
  'mock-visit-3': {
    number: 20503,
    device: {
      category: 'smartphone',
      brand: 'Samsung',
      model: 'Galaxy A12',
      storage: '64 GB',
      powersOn: 'yes',
    },
    photos: [
      require('./photos/galaxy-a12-front.jpg'),
      require('./photos/galaxy-a12-back.jpg'),
      require('./photos/galaxy-a12-sides.jpg'),
      require('./photos/galaxy-a12-damage.jpg'),
    ],
    amount: 1250,
    timeWindow: '11 am–1 pm',
    address: 'House 42, Block G',
    area: 'Johar Town',
    phone: '03130000000',
  },
  'mock-visit-4': {
    number: 20504,
    device: {
      category: 'laptop',
      brand: 'HP',
      model: 'ProBook 440',
      storage: '256 GB',
      powersOn: 'yes',
    },
    photos: [require('./photos/hp-pavilion-15.jpg')],
    amount: 6200,
    timeWindow: '2–4 pm',
    address: 'House 87, Block F1',
    area: 'Wapda Town',
    phone: '03140000000',
  },
  'mock-visit-5': {
    number: 20505,
    device: {
      category: 'tablet',
      brand: 'Lenovo',
      model: 'Tab M10',
      storage: '32 GB',
      powersOn: 'yes',
    },
    photos: [require('./photos/lenovo-tab-m8.jpg')],
    amount: 1800,
    timeWindow: '2–4 pm',
    address: 'near Akbar Chowk',
    area: 'Township',
    phone: '03150000000',
    damage: 'Scratched back',
  },
  'mock-visit-6': {
    number: 20506,
    device: {
      category: 'smartphone',
      brand: 'Oppo',
      model: 'A54',
      storage: '64 GB',
      powersOn: 'yes',
    },
    photos: [require('./photos/oppo-a54.jpg')],
    amount: 1150,
    timeWindow: '5–7 pm',
    address: '18-C, Main Boulevard',
    area: 'Gulberg',
    phone: '03160000000',
  },
};

const photoTypes = ['front', 'back', 'sides', 'damage'] as const;

/** The pickup is always today in Pakistan, whatever the date is. */
export function createVisits(accountId: string, now: Date): Submission[] {
  const visit = visits[accountId];
  if (!visit) return [];
  const { number, device, photos, amount, timeWindow, address, area, phone } = visit;
  const at = (hours: number) => hoursFrom(now, hours);
  const submission = activeSubmission(number, device, photos[0], [
    ['submitted', at(-50)],
    ['offerAccepted', at(-49)],
    ['pickupScheduled', at(-48)],
    ...(visit.collected ? [['deviceVerified', minutesAgo(now, 30)] as const] : []),
  ]);
  return [
    {
      ...submission,
      photos: photos.map((image, index) => ({ type: photoTypes[index], image })),
      assessment: {
        ...createAssessment(number, visit.damage),
        ...(number === 20503 && {
          visibleDamage: [
            { title: 'Cracked screen', detail: 'Lower left corner' },
            { title: 'Light scratches', detail: 'Frame, right side' },
          ],
          undamagedParts: ['Back cover'],
        }),
      },
      offer: { ...createOffer(number, amount, at(-49.5)), acceptedAt: at(-49) },
      pickup: {
        date: toIsoDate(now),
        timeWindow,
        address,
        area,
        phone,
        location: locate(address, area),
        agentId: 'mock-agent',
        agentName: 'Bilal Ahmed',
        agentPhone: '03010000000',
        ...(visit.collected && { verificationStartedAt: minutesAgo(now, 42) }),
      },
    },
  ];
}
