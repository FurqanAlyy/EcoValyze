// Mock only. The submissions, pickups and payouts of the admin designs. Prices are sample data.
import type { LahoreArea } from '@/types/pickup';
import type {
  Declined,
  IsoDate,
  IsoDateTime,
  Offer,
  PickupWindow,
  Pkr,
  SubmissionStatus,
} from '@/types/submission';

import type {
  AdminStamp,
  Database,
  StoredPhoto,
  StoredSubmission,
  StoredVisit,
} from './database';
import { atTime, getDay } from './dates';
import { locate } from './locations';
import type { PhotoId } from './photos';
import { findModel } from './rates';
import { settings } from './settings';

const minute = 60 * 1000;
const hour = 60 * minute;

const bilal = { agentId: 'agent-118', agentName: 'Bilal Ahmed', agentPhone: '03010000118' };
const adeel = { agentId: 'agent-121', agentName: 'Adeel Raza', agentPhone: '03010000121' };
const hina = { adminId: 'admin-1', adminName: 'Hina Tariq' };
const asad = { adminId: 'admin-2', adminName: 'Asad Mehdi' };

type Sample = {
  number: number;
  photo: PhotoId;
  device: string;
  customer: string;
  confidence: number;
  offer?: Pkr;
  status: SubmissionStatus;
  /** Before today. */
  days: number;
};
type Plan = {
  window: PickupWindow;
  area: LahoreArea;
  address: string;
  agent?: typeof bilal;
  /** Counted from today. */
  day?: number;
  /** When the agent verified it. */
  verifiedAt?: string;
};
type Paid = { days: number; reference: string; by: Omit<AdminStamp, 'at'> };

const samples: Sample[] = [
  ...toSamples([
    [20424, 'crackedFront', 'Xiaomi Redmi 9C', 'Usman Raza', 54, 0, 'underReview', 0],
    [20423, 'phoneFront', 'Samsung Galaxy A13', 'Sana Iqbal', 94, 1150, 'submitted', 0],
    [20422, 'laptopDark', 'Lenovo IdeaPad 3', 'Hamza Siddiqui', 61, 0, 'underReview', 1],
    [20421, 'phoneTeal', 'Infinix Hot 10', 'Mariam Aslam', 92, 1100, 'offerAccepted', 1],
    [20420, 'phoneLight', 'Tecno Spark 7', 'Imran Butt', 58, 0, 'underReview', 2],
    [20419, 'phoneBack', 'Oppo A54', 'Fatima Noor', 96, 1400, 'pickupScheduled', 2],
    [20418, 'phoneA12', 'Samsung Galaxy A12', 'Ayesha Khan', 91, 1250, 'pickupScheduled', 3],
    [20417, 'laptop', 'Dell Latitude 5400', 'Ali Hassan', 97, 4700, 'deviceVerified', 3],
    [20416, 'phoneSide', 'Infinix Note 8', 'Zainab Malik', 93, 950, 'deviceVerified', 4],
    [20415, 'phoneDamage', 'Samsung Galaxy M12', 'Bushra Anwar', 95, 1320, 'paid', 5],
    [20414, 'phoneLight', 'Vivo Y20', 'Noman Sheikh', 90, 0, 'declined', 5],
    [20413, 'laptopDark', 'HP ProBook 440', 'Omar Farooq', 95, 5100, 'pickupScheduled', 5],
    [20412, 'laptopDark', 'Lenovo Tab M10', 'Usman Tariq', 92, 2634, 'pickupScheduled', 5],
    [20411, 'phoneTeal', 'Vivo Y20', 'Saad Mirza', 92, 1180, 'pickupScheduled', 5],
    [20410, 'laptop', 'HP EliteBook 840', 'Nida Aslam', 94, 5400, 'pickupScheduled', 6],
    [20409, 'phoneFront', 'Samsung Galaxy A13', 'Hassan Javed', 96, 1190, 'pickupScheduled', 6],
    [20408, 'laptopDark', 'Lenovo ThinkPad T480', 'Rabia Saleem', 93, 5200, 'pickupScheduled', 6],
    [20407, 'phoneLight', 'Infinix Hot 10', 'Kashif Mehmood', 91, 1090, 'pickupScheduled', 7],
    [20406, 'phoneSide', 'Oppo A54', 'Lubna Tahir', 97, 1380, 'cancelled', 7],
    [20405, 'phoneDamage', 'Tecno Spark 7', 'Waleed Anjum', 88, 620, 'declined', 7],
    [20404, 'phoneTeal', 'Samsung Galaxy A12', 'Sidra Khalid', 94, 1240, 'cancelled', 8],
    [20402, 'laptop', 'HP ProBook 440', 'Danish Iqbal', 96, 5150, 'paid', 9],
    // Only for the closed visits and for other days, which the designs do not show.
    [20401, 'phoneTeal', 'Vivo Y20', 'Adnan Mirza', 93, 1160, 'offerAccepted', 9],
    [20400, 'laptopDark', 'HP ProBook 440', 'Saima Yousaf', 91, 0, 'declined', 9],
    [20399, 'phoneA12', 'Samsung Galaxy A12', 'Haris Waheed', 95, 1250, 'pickupScheduled', 9],
    [20398, 'phoneLight', 'Infinix Hot 10', 'Komal Shah', 90, 1070, 'pickupScheduled', 10],
    [20396, 'phoneBack', 'Oppo A54', 'Mahnoor Shah', 97, 1380, 'paid', 13],
    [20377, 'laptop', 'HP Pavilion 15', 'Ayesha Khan', 92, 9400, 'paid', 25],
  ]),
];

const morning: PickupWindow = '11 am–1 pm';
const afternoon: PickupWindow = '2–4 pm';
const evening: PickupWindow = '5–7 pm';

const pickups: Record<number, Plan> = {
  20417: { window: morning, area: 'Model Town', address: 'House 11, Block C', agent: bilal, verifiedAt: '11:08' },
  20416: { window: morning, area: 'Garden Town', address: 'Flat 6, Ahmed Block', agent: bilal, verifiedAt: '11:26' },
  20418: { window: morning, area: 'Johar Town', address: 'House 42, Block G', agent: bilal },
  20413: { window: afternoon, area: 'Wapda Town', address: 'House 87, Block F1', agent: bilal },
  20412: { window: afternoon, area: 'Township', address: 'near Akbar Chowk', agent: bilal },
  20419: { window: evening, area: 'Gulberg', address: '18-C, Main Boulevard', agent: bilal },
  20411: { window: afternoon, area: 'Iqbal Town', address: 'House 5, Huma Block', agent: adeel },
  20410: { window: afternoon, area: 'Faisal Town', address: 'House 63, Block A', agent: adeel },
  20409: { window: evening, area: 'Model Town', address: 'House 140, Block J', agent: adeel },
  20408: { window: evening, area: 'Gulberg', address: 'House 22, Block E' },
  20407: { window: evening, area: 'Samanabad', address: 'House 9, Main Road' },
  20399: { window: morning, area: 'Johar Town', address: 'House 310, Block R1', agent: bilal, day: 2 },
  20398: { window: afternoon, area: 'Iqbal Town', address: 'House 78, Karim Block', day: 2 },
  20415: { window: afternoon, area: 'DHA', address: 'House 51, Phase 4', agent: adeel, day: -5, verifiedAt: '14:40' },
  20402: { window: morning, area: 'Cantt', address: 'House 7, Street 3', agent: bilal, day: -8, verifiedAt: '11:50' },
  20396: { window: evening, area: 'Gulberg', address: 'House 30, Block L', agent: bilal, day: -12, verifiedAt: '17:20' },
  20377: { window: afternoon, area: 'Johar Town', address: 'House 42, Block G', agent: bilal, day: -21, verifiedAt: '14:40' },
};

const paid: Record<number, Paid> = {
  20415: { days: 5, reference: 'EVT-779015', by: hina },
  20402: { days: 7, reference: 'EVT-778340', by: asad },
  20396: { days: 11, reference: 'EVT-776902', by: hina },
  20377: { days: 21, reference: 'EVT-771204', by: hina },
};

const accounts: Record<string, [bankName: string, last4: string]> = {
  'Ali Hassan': ['Bank Alfalah', '7215'],
  'Zainab Malik': ['Meezan Bank', '0482'],
  'Bushra Anwar': ['HBL', '9034'],
  'Danish Iqbal': ['Bank Alfalah', '1168'],
  'Mahnoor Shah': ['Meezan Bank', '5527'],
  'Ayesha Khan': ['Meezan Bank', '3316'],
};

/** What the designs say, and when and by whom the visits of yesterday were closed. */
const declined: Record<number, Omit<Declined, 'at'>> = {
  20414: { reason: 'The phone is still locked to another account.', offer: 'none' },
  20405: { reason: 'Price is too low.', offer: 'revised' },
  20400: { reason: 'We do not buy this model yet.', offer: 'none' },
};
const cancelled: Record<number, string> = {
  20406: 'Cancelled by the customer before pickup.',
  20404: 'Nobody was home at the pickup time.',
};

type SampleVisit = Pick<StoredVisit, 'outcome' | 'note' | 'agreedAmount'> & {
  number: number;
  plan: Plan;
  closedAt: string;
  foundModel?: string;
};
const visits: SampleVisit[] = [
  {
    number: 20404,
    outcome: 'notAvailable',
    closedAt: '12:20',
    note: 'Nobody opened the door, and two calls were not answered.',
    agreedAmount: 1240,
    plan: { window: morning, area: 'Ichhra', address: 'House 14, Rehmanpura', agent: bilal },
  },
  {
    number: 20400,
    outcome: 'differentModel',
    closedAt: '14:35',
    note: 'The label under the laptop says Dell Latitude 5400.',
    agreedAmount: 5050,
    foundModel: 'Dell Latitude 5400',
    plan: { window: afternoon, area: 'Faisal Town', address: 'House 21, Block C', agent: adeel },
  },
  {
    number: 20401,
    outcome: 'noReply',
    closedAt: '15:25',
    note: 'The back cover is cracked. The customer was asked about the new price and did not answer.',
    agreedAmount: 1160,
    plan: { window: afternoon, area: 'Model Town', address: 'House 8, Block K', agent: bilal },
  },
  {
    number: 20405,
    outcome: 'declined',
    closedAt: '17:50',
    note: 'The customer kept the phone. Price is too low.',
    agreedAmount: 620,
    plan: { window: evening, area: 'Walton', address: 'House 66, Main Walton Road', agent: adeel },
  },
];

export function createSubmissions(
  now: Date,
): Pick<
  Database,
  'submissions' | 'visits' | 'bankAccounts' | 'ibanViews' | 'actions' | 'stock'
> {
  const submissions = samples.map((sample) => createSubmission(sample, now));
  const customers = new Map(submissions.map(({ customer }) => [customer.name, customer]));
  return {
    submissions,
    visits: visits.map(({ number, plan, closedAt, foundModel, ...visit }): StoredVisit => {
      const sample = samples.find((item) => item.number === number);
      const photo = sample?.photo ?? 'phoneFront';
      return {
        ...visit,
        id: `visit-EV-${number}-0`,
        reference: `EV-${number}`,
        pickup: createPickup({ ...plan, day: -1 }, getPhone(number), now),
        agentName: plan.agent?.agentName ?? '',
        deviceName: sample?.device ?? '',
        customerName: sample?.customer ?? '',
        closedAt: atTime(getDay(now, -1), closedAt),
        ...(foundModel && {
          found: { model: findModel(foundModel), photos: createPhotos(photo), damage: [] },
        }),
      };
    }),
    bankAccounts: [...customers.values()].map(({ id, name }, index) => {
      const [bankName, last4] = accounts[name] ?? ['HBL', String(2000 + index * 137)];
      return { customerId: id, accountTitle: name, bankName, iban: createIban(last4), version: 1 };
    }),
    ibanViews: [],
    actions: [],
    stock: Array.from({ length: 34 }, (_, index) => ({
      reference: `EV-${20290 + index * 2}`,
      category: 'smartphone',
      receivedAt: atTime(getDay(now, -12 + Math.floor(index / 4)), '18:20'),
    })),
  };
}

/** Clearly not real: the check digits 00 and the bank code TEST do not exist. */
export function createIban(last4: string): string {
  return `PK00TEST${last4.padStart(16, '0')}`;
}

function toSamples(
  rows: [number, PhotoId, string, string, number, Pkr, SubmissionStatus, number][],
): Sample[] {
  return rows.map(([number, photo, device, customer, confidence, offer, status, days]) => ({
    number,
    photo,
    device,
    customer,
    confidence,
    offer: offer || undefined,
    status,
    days,
  }));
}

function getPhone(number: number): string {
  return `030000${number}`;
}

/** The cracked phone of the review design has its own four photos. */
export function createPhotos(front: PhotoId): StoredPhoto[] {
  if (front === 'crackedFront') {
    return [
      { type: 'front', image: front },
      { type: 'back', image: 'crackedBack' },
      { type: 'sides', image: 'crackedSide' },
      { type: 'damage', image: 'crackedDamage' },
    ];
  }
  if (front.startsWith('laptop')) {
    return [
      { type: 'front', image: front },
      { type: 'back', image: front === 'laptop' ? 'laptopDark' : 'laptop' },
    ];
  }
  return [
    { type: 'front', image: front },
    { type: 'back', image: front === 'phoneBack' ? 'phoneFront' : 'phoneBack' },
    { type: 'sides', image: 'phoneSide' },
    { type: 'damage', image: 'phoneDamage' },
  ];
}

/** Like the mobile app: nothing is collected on a Sunday. Today is always used for the demo. */
function getPickupDay(now: Date, offset: number): IsoDate {
  const date = getDay(now, offset);
  return offset > 0 && new Date(date).getUTCDay() === 0 ? getDay(now, offset + 1) : date;
}

function createPickup(
  { window, area, address, agent, day = 0 }: Plan,
  phone: string,
  now: Date,
) {
  return {
    date: getPickupDay(now, day),
    timeWindow: window,
    address,
    area,
    phone,
    location: locate(address, area),
    ...agent,
  };
}

/** Collection and margin are those of the rates. The rest is made to add up. */
export function createOffer(
  amount: Pkr,
  category: StoredSubmission['device']['category'],
  createdAt: number,
  isAccepted: boolean,
): Offer {
  const fixed = { smartphone: [310, 120], laptop: [1300, 500], tablet: [420, 180] } as const;
  const [collection, margin] = fixed[category];
  return {
    id: `offer-${createdAt}-${amount}`,
    amount,
    breakdown: {
      recoverableMaterials: amount + collection + margin,
      condition: 0,
      collectionAndProcessing: -collection,
      platformMargin: -margin,
    },
    ratesUpdatedAt: toIso(createdAt - 2 * hour),
    createdAt: toIso(createdAt),
    expiresAt: toIso(createdAt + settings.offerHours * hour),
    ...(isAccepted && { acceptedAt: toIso(createdAt + 15 * minute) }),
  };
}

/** Each is a little later than the one before. Nothing is later than now. */
function getSubmittedAt({ number, days }: Sample, now: Date): number {
  const minutes = 8 * 60 + Math.max(0, number - 20390) * 12;
  const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  return Math.min(
    new Date(atTime(getDay(now, -days), time)).getTime(),
    now.getTime() - (20425 - number) * 4 * minute,
  );
}

function createSubmission(sample: Sample, now: Date): StoredSubmission {
  const { number, photo, device, customer, confidence, offer, status } = sample;
  const model = findModel(device);
  const createdAt = getSubmittedAt(sample, now);
  const plan = pickups[number];
  const payment = paid[number];
  const visit = visits.find((item) => item.number === number);
  const pickup = plan && createPickup(plan, getPhone(number), now);
  /** Never in the future, such as when the demo is opened early in the morning. */
  const onDay = (days: number, time: string, order = 1) =>
    Math.min(new Date(atTime(getDay(now, days), time)).getTime(), now.getTime() - order * 5 * minute);

  const history: StoredSubmission['statusHistory'] = [];
  const add = (next: SubmissionStatus, at: number) => history.push({ status: next, at: toIso(at) });
  add('submitted', createdAt);
  if (status === 'underReview' || (status === 'declined' && !offer && !visit)) {
    add('underReview', createdAt + 2 * minute);
  }
  const wasAccepted = status !== 'submitted' && (offer !== undefined || visit !== undefined);
  if (wasAccepted) add('offerAccepted', createdAt + 17 * minute);
  if (pickup || visit || number === 20406) add('pickupScheduled', createdAt + 30 * minute);
  const visitedAt = visit ? onDay(-1, visit.closedAt) : 0;
  if (visit?.outcome === 'differentModel') add('underReview', visitedAt);
  const verifiedAt = plan?.verifiedAt
    ? onDay(plan.day ?? 0, plan.verifiedAt, 20426 - number - 8)
    : undefined;
  if (verifiedAt) add('deviceVerified', verifiedAt);
  const paidAt = payment ? onDay(-payment.days, '17:30') : undefined;
  if (paidAt) add('paid', paidAt);
  const endedAt =
    visit?.outcome === 'differentModel'
      ? visitedAt + 2 * hour
      : visit
        ? visitedAt
        : createdAt + 3 * hour;
  if (status === 'declined' || status === 'cancelled') add(status, endedAt);
  if (visit?.outcome === 'noReply') add('offerAccepted', visitedAt);

  const [bankName, last4] = accounts[customer] ?? ['HBL', '0000'];
  return {
    reference: `EV-${number}`,
    version: 1,
    customer: {
      id: `customer-${customer.toLowerCase().replaceAll(' ', '-')}`,
      name: customer,
      phone: getPhone(number),
    },
    device: { category: model.category, name: device },
    photos: createPhotos(photo),
    assessment: {
      suggestion: { model, confidence },
      // As in the review design.
      damage: number === 20424 ? ['crackedScreen', 'scratchedFrame'] : ['scratchedFrame'],
    },
    status,
    createdAt: toIso(createdAt),
    reviewReason:
      visit?.outcome === 'differentModel'
        ? 'differentModel'
        : status === 'underReview'
          ? 'requested'
          : undefined,
    reviews: [],
    offer: offer
      ? createOffer(offer, model.category, createdAt + 2 * minute, wasAccepted)
      : undefined,
    revisedOffer:
      visit?.outcome === 'noReply'
        ? { amount: 960, decision: 'pending' }
        : visit?.outcome === 'declined'
          ? { amount: 420, decision: 'declined' }
          : undefined,
    pickup,
    payment:
      payment && paidAt && offer
        ? {
            amount: offer,
            paidAt: toIso(paidAt),
            transferReference: payment.reference,
            bankName,
            accountLast4: last4,
            by: { ...payment.by, at: toIso(paidAt) },
          }
        : undefined,
    declined: declined[number] && { ...declined[number], at: toIso(endedAt) },
    cancelled: cancelled[number] ? { at: toIso(endedAt), reason: cancelled[number] } : undefined,
    statusHistory: history,
  };
}

function toIso(time: number): IsoDateTime {
  return new Date(time).toISOString();
}

