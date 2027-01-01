// Mock only. Sample data from the designs, not real prices or AI results.
import type {
  Device,
  IsoDateTime,
  NewSubmission,
  Offer,
  PhotoSource,
  Pkr,
  Review,
  Submission,
  SubmissionStatus,
} from '@/types/submission';

const galaxyA12Photo: PhotoSource = require('./photos/galaxy-a12-front.jpg');
const pavilionPhoto: PhotoSource = require('./photos/hp-pavilion-15.jpg');
const hot10Photo: PhotoSource = require('./photos/infinix-hot-10.jpg');
const tabM8Photo: PhotoSource = require('./photos/lenovo-tab-m8.jpg');
const tabA7Photo: PhotoSource = require('./photos/galaxy-tab-a7.jpg');
const inspironPhoto: PhotoSource = require('./photos/dell-inspiron-15.jpg');
const oppoPhoto: PhotoSource = require('./photos/oppo-a54.jpg');

const place = { address: 'House 42, Block G', area: 'Johar Town', phone: '03000000000' } as const;
const agentName = 'Bilal Ahmed';
const bankName = 'Meezan Bank';
const accountLast4 = '3316';

const galaxyA12: Device = {
  category: 'smartphone',
  brand: 'Samsung',
  model: 'Galaxy A12',
  storage: '64 GB',
  powersOn: 'yes',
};
const hot10: Device = {
  category: 'smartphone',
  brand: 'Infinix',
  model: 'Hot 10',
  storage: '64 GB',
  powersOn: 'no',
};
const pavilion: Device = {
  category: 'laptop',
  brand: 'HP',
  model: 'Pavilion 15',
  storage: '512 GB',
  powersOn: 'yes',
};
const tabM8: Device = {
  category: 'tablet',
  brand: 'Lenovo',
  model: 'Tab M8',
  storage: '32 GB',
  powersOn: 'yes',
};
const tabA7: Device = {
  category: 'tablet',
  brand: 'Samsung',
  model: 'Galaxy Tab A7',
  storage: '32 GB',
  powersOn: 'yes',
};
const inspiron: Device = {
  category: 'laptop',
  brand: 'Dell',
  model: 'Inspiron 15',
  storage: '256 GB',
  powersOn: 'yes',
};
const oppoA54: Device = {
  category: 'smartphone',
  brand: 'Oppo',
  model: 'A54',
  storage: '64 GB',
  powersOn: 'yes',
};

/** Waiting for the customer to answer the revised offer, so the saved status has not moved on. */
const galaxyA12Submission: Submission = {
  id: 'mock-submission-20418',
  reference: 'EV-20418',
  status: 'pickupScheduled',
  createdAt: '2026-12-30T18:10:00+05:00',
  updatedAt: '2027-01-02T11:42:00+05:00',
  device: galaxyA12,
  photos: [
    { type: 'front', image: galaxyA12Photo },
    { type: 'back', image: require('./photos/galaxy-a12-back.jpg') },
    { type: 'sides', image: require('./photos/galaxy-a12-sides.jpg') },
    { type: 'damage', image: require('./photos/galaxy-a12-damage.jpg') },
  ],
  assessment: {
    id: 'mock-assessment-20418',
    status: 'identified',
    suggestion: {
      model: { id: 'galaxy-a12', category: 'smartphone', brand: 'Samsung', name: 'Galaxy A12' },
      confidence: 91,
    },
    visibleDamage: [
      { title: 'Cracked screen', detail: 'Lower left corner' },
      { title: 'Light scratches', detail: 'Frame, right side' },
    ],
    undamagedParts: ['Back cover'],
    repairabilityScore: 62,
    recommendation:
      'This phone can be repaired. A new screen would fix the main damage, so compare a repair quote before you sell.',
  },
  offer: {
    id: 'mock-offer-20418',
    amount: 1250,
    breakdown: {
      recoverableMaterials: 1900,
      condition: -220,
      collectionAndProcessing: -310,
      platformMargin: -120,
    },
    ratesUpdatedAt: '2026-12-30T09:00:00+05:00',
    createdAt: '2026-12-30T18:12:00+05:00',
    expiresAt: '2027-01-01T18:12:00+05:00',
    acceptedAt: '2026-12-30T18:24:00+05:00',
  },
  revisedOffer: {
    amount: 1050,
    reason: 'The back cover is cracked near the camera. It was not visible in your photos.',
    evidencePhoto: require('./photos/galaxy-a12-evidence.jpg'),
    decision: 'pending',
    sentAt: '2027-01-02T11:42:00+05:00',
  },
  pickup: { date: '2027-01-02', timeWindow: '11 am–1 pm', ...place, agentName },
  statusHistory: [
    { status: 'submitted', at: '2026-12-30T18:10:00+05:00' },
    { status: 'offerAccepted', at: '2026-12-30T18:24:00+05:00' },
    { status: 'pickupScheduled', at: '2026-12-30T18:31:00+05:00' },
  ],
};

const pastSubmissions: Submission[] = [
  paidSubmission({
    number: 20377,
    device: pavilion,
    photo: pavilionPhoto,
    amount: 9400,
    transferReference: 'EVT-771204',
    submittedAt: '2026-12-08T15:00:00+05:00',
    acceptedAt: '2026-12-08T15:20:00+05:00',
    scheduledAt: '2026-12-09T10:00:00+05:00',
    pickupDate: '2026-12-12',
    verifiedAt: '2026-12-12T14:40:00+05:00',
    paidAt: '2026-12-12T16:05:00+05:00',
  }),
  paidSubmission({
    number: 20341,
    device: hot10,
    photo: hot10Photo,
    amount: 980,
    transferReference: 'EVT-768930',
    submittedAt: '2026-11-25T15:00:00+05:00',
    acceptedAt: '2026-11-25T15:20:00+05:00',
    scheduledAt: '2026-11-26T10:00:00+05:00',
    pickupDate: '2026-11-28',
    verifiedAt: '2026-11-28T15:30:00+05:00',
    paidAt: '2026-11-28T17:20:00+05:00',
  }),
  declinedSubmission({
    number: 20298,
    device: tabM8,
    photo: tabM8Photo,
    amount: 1600,
    reason: 'I will repair it',
    submittedAt: '2026-11-09T15:00:00+05:00',
    declinedAt: '2026-11-09T15:20:00+05:00',
  }),
  paidSubmission({
    number: 20219,
    device: tabA7,
    photo: tabA7Photo,
    amount: 2300,
    transferReference: 'EVT-754418',
    submittedAt: '2026-10-11T15:00:00+05:00',
    acceptedAt: '2026-10-11T15:20:00+05:00',
    scheduledAt: '2026-10-12T10:00:00+05:00',
    pickupDate: '2026-10-14',
    verifiedAt: '2026-10-14T15:30:00+05:00',
    paidAt: '2026-10-14T17:00:00+05:00',
  }),
  paidSubmission({
    number: 20106,
    device: inspiron,
    photo: inspironPhoto,
    amount: 7800,
    transferReference: 'EVT-741052',
    submittedAt: '2026-08-29T15:00:00+05:00',
    acceptedAt: '2026-08-29T15:20:00+05:00',
    scheduledAt: '2026-08-31T10:00:00+05:00',
    pickupDate: '2026-09-02',
    verifiedAt: '2026-09-02T15:30:00+05:00',
    paidAt: '2026-09-02T17:00:00+05:00',
  }),
  declinedSubmission({
    number: 20088,
    device: oppoA54,
    photo: oppoPhoto,
    amount: 1150,
    reason: 'Price is too low',
    submittedAt: '2026-08-21T15:00:00+05:00',
    declinedAt: '2026-08-21T15:20:00+05:00',
  }),
];

type CreatedSubmission = { accountId: string; draftId: string; submission: Submission };

/** Kept in memory, so they are lost when the app reloads. */
let created: CreatedSubmission[] = [];

/** The latest version of every submission that changed after it was created. */
const saved = new Map<string, Submission>();

export function saveSubmission(submission: Submission): Submission {
  saved.set(submission.id, submission);
  return submission;
}

/** Creates one submission for each draft, however many times it is sent. */
export function addSubmission(accountId: string, input: NewSubmission, now: Date): Submission {
  const existing = created.find(
    (item) => item.accountId === accountId && item.draftId === input.draftId,
  );
  if (existing) return existing.submission;
  const number = 20450 + created.length;
  const at = now.toISOString();
  const submission: Submission = {
    id: `mock-submission-${number}`,
    reference: `EV-${number}`,
    status: 'submitted',
    createdAt: at,
    updatedAt: at,
    device: input.device,
    photos: input.photos,
    noVisibleDamage: input.noVisibleDamage,
    statusHistory: [{ status: 'submitted', at }],
  };
  created.push({ accountId, draftId: input.draftId, submission });
  return submission;
}

/** Returns only the submissions of the given account. A new account has none. */
export function findSubmissionsOf(accountId: string, now: Date): Submission[] {
  const own = created.filter((item) => item.accountId === accountId);
  return [
    ...own.map(({ submission }) => submission),
    ...findSampleSubmissions(accountId, now),
  ].map((submission) => saved.get(submission.id) ?? submission);
}

/** Undefined when it does not exist or belongs to another account. */
export function findSubmission(accountId: string, id: string, now: Date): Submission | undefined {
  return findSubmissionsOf(accountId, now).find((submission) => submission.id === id);
}

function findSampleSubmissions(accountId: string, now: Date): Submission[] {
  switch (accountId) {
    case 'mock-consumer':
      return [galaxyA12Submission, ...pastSubmissions];
    case 'mock-past':
      return [
        declinedSubmission({
          number: 20402,
          device: oppoA54,
          photo: oppoPhoto,
          amount: 1150,
          reason: 'Price is too low',
          submittedAt: '2026-12-20T15:00:00+05:00',
          declinedAt: '2026-12-20T15:20:00+05:00',
        }),
      ];
    case 'mock-several':
      return getSeveralWithAction(now);
    case 'mock-newest':
      return getSeveralWithoutAction(now);
    case 'mock-homeerror':
      return [activeSubmission(20431, tabA7, tabA7Photo, [['submitted', hoursFrom(now, -2)]])];
    default:
      return [];
  }
}

const firstLoadFailures = new Set<string>();

/** Makes the first load of one account fail, so Try again can be tested by hand. */
export function shouldFailFirstLoad(accountId: string): boolean {
  if (accountId !== 'mock-homeerror' || firstLoadFailures.has(accountId)) return false;
  firstLoadFailures.add(accountId);
  return true;
}

/** Used by tests, to start each one from the same state. */
export function resetMockSubmissions(): void {
  firstLoadFailures.clear();
  created = [];
  saved.clear();
}

/** What a person confirmed for the Infinix Hot 10. */
const hot10Review: Omit<Review, 'at'> = {
  model: { id: 'hot-10', category: 'smartphone', brand: 'Infinix', name: 'Hot 10' },
  visibleDamage: [{ title: 'Cracked screen', detail: 'Top right corner' }],
  undamagedParts: ['Back cover'],
};

/** An older offer waits for an answer. Times follow the clock, so the offer never expires. */
function getSeveralWithAction(now: Date): Submission[] {
  return [
    {
      ...activeSubmission(20425, inspiron, inspironPhoto, [
        ['submitted', hoursFrom(now, -30)],
        ['offerAccepted', hoursFrom(now, -29)],
        ['pickupScheduled', hoursFrom(now, -28)],
      ]),
      offer: { ...createOffer(7800, hoursFrom(now, -29.5)), acceptedAt: hoursFrom(now, -29) },
      pickup: { date: hoursFrom(now, 48).slice(0, 10), timeWindow: '2–4 pm', ...place, agentName },
    },
    {
      ...activeSubmission(20421, hot10, hot10Photo, [
        ['submitted', hoursFrom(now, -40)],
        ['underReview', hoursFrom(now, -39)],
      ]),
      offer: createOffer(980, hoursFrom(now, -20)),
      review: { ...hot10Review, at: hoursFrom(now, -20) },
    },
    activeSubmission(20429, tabM8, tabM8Photo, [['submitted', hoursFrom(now, -3)]]),
  ];
}

/** An expired offer does not need action, so the newest submission comes first. */
function getSeveralWithoutAction(now: Date): Submission[] {
  return [
    {
      ...activeSubmission(20417, hot10, hot10Photo, [
        ['submitted', hoursFrom(now, -120)],
        ['underReview', hoursFrom(now, -119)],
      ]),
      offer: createOffer(980, hoursFrom(now, -118)),
      review: { ...hot10Review, at: hoursFrom(now, -118) },
    },
    activeSubmission(20430, tabA7, tabA7Photo, [
      ['submitted', hoursFrom(now, -5)],
      ['underReview', hoursFrom(now, -4)],
    ]),
  ];
}

function activeSubmission(
  number: number,
  device: Device,
  photo: PhotoSource,
  history: [SubmissionStatus, IsoDateTime][],
): Submission {
  const [, createdAt] = history[0];
  const [status, updatedAt] = history[history.length - 1];
  return {
    id: `mock-submission-${number}`,
    reference: `EV-${number}`,
    status,
    createdAt,
    updatedAt,
    device,
    photos: [{ type: 'front', image: photo }],
    statusHistory: history.map(([step, at]) => ({ status: step, at })),
  };
}

type PastInput = {
  number: number;
  device: Device;
  photo: PhotoSource;
  amount: Pkr;
  submittedAt: IsoDateTime;
};

function paidSubmission(
  input: PastInput & {
    transferReference: string;
    acceptedAt: IsoDateTime;
    scheduledAt: IsoDateTime;
    pickupDate: string;
    verifiedAt: IsoDateTime;
    paidAt: IsoDateTime;
  },
): Submission {
  return {
    ...activeSubmission(input.number, input.device, input.photo, [
      ['submitted', input.submittedAt],
      ['offerAccepted', input.acceptedAt],
      ['pickupScheduled', input.scheduledAt],
      ['deviceVerified', input.verifiedAt],
      ['paid', input.paidAt],
    ]),
    offer: { ...createOffer(input.amount, getOfferTime(input.submittedAt)), acceptedAt: input.acceptedAt },
    pickup: { date: input.pickupDate, timeWindow: '2–4 pm', ...place, agentName },
    payment: {
      amount: input.amount,
      paidAt: input.paidAt,
      transferReference: input.transferReference,
      bankName,
      accountLast4,
    },
  };
}

function declinedSubmission(
  input: PastInput & { reason: string; declinedAt: IsoDateTime },
): Submission {
  return {
    ...activeSubmission(input.number, input.device, input.photo, [
      ['submitted', input.submittedAt],
      ['declined', input.declinedAt],
    ]),
    offer: createOffer(input.amount, getOfferTime(input.submittedAt)),
    declined: { at: input.declinedAt, reason: input.reason, offer: 'first' },
  };
}

/** The designs give a breakdown only for the Galaxy A12, so the others use made-up shares. */
function createOffer(amount: Pkr, createdAt: IsoDateTime): Offer {
  const condition = -Math.round(amount * 0.15);
  const collectionAndProcessing = -Math.round(amount * 0.2);
  const platformMargin = -Math.round(amount * 0.1);
  return {
    id: `mock-offer-${createdAt}`,
    amount,
    breakdown: {
      recoverableMaterials: amount - condition - collectionAndProcessing - platformMargin,
      condition,
      collectionAndProcessing,
      platformMargin,
    },
    ratesUpdatedAt: createdAt,
    createdAt,
    expiresAt: hoursFrom(new Date(createdAt), 48),
  };
}

/** Two minutes after submitting, like the Galaxy A12. */
function getOfferTime(submittedAt: IsoDateTime): IsoDateTime {
  return hoursFrom(new Date(submittedAt), 2 / 60);
}

function hoursFrom(date: Date, hours: number): IsoDateTime {
  return new Date(date.getTime() + hours * 60 * 60 * 1000).toISOString();
}
