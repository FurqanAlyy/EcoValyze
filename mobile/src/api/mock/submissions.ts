// Mock only. Sample data from the designs, not real prices or AI results.
import type {
  Device,
  IsoDate,
  IsoDateTime,
  NewSubmission,
  Offer,
  PhotoSource,
  Pickup,
  Pkr,
  Review,
  RevisedOffer,
  Submission,
  SubmissionStatus,
} from '@/types/submission';
import { toIsoDate } from '@/utils/pakistanTime';
import { isWaitingForApproval } from '@/utils/submissions';

import { findById, getAccounts, type MockAccount } from './accounts';
import {
  activeSubmission,
  atTime,
  createAssessment,
  createOffer,
  getDay,
  getPickupDate,
  hoursFrom,
  minutesAgo,
} from './builders';
import { locate } from './locations';
import {
  recordNotifications,
  renewSampleNotifications,
  resetMockNotifications,
} from './notifications';
import { resetVisitRecords } from './visitRecords';
import { createVisits } from './visits';

const galaxyA12Photo: PhotoSource = require('./photos/galaxy-a12-front.jpg');
const pavilionPhoto: PhotoSource = require('./photos/hp-pavilion-15.jpg');
const hot10Photo: PhotoSource = require('./photos/infinix-hot-10.jpg');
const tabM8Photo: PhotoSource = require('./photos/lenovo-tab-m8.jpg');
const tabA7Photo: PhotoSource = require('./photos/galaxy-tab-a7.jpg');
const inspironPhoto: PhotoSource = require('./photos/dell-inspiron-15.jpg');
const oppoPhoto: PhotoSource = require('./photos/oppo-a54.jpg');

const place = {
  address: 'House 42, Block G',
  area: 'Johar Town',
  phone: '03000000000',
  location: locate('House 42, Block G', 'Johar Town'),
} as const;
export const sampleAgent = {
  agentId: 'mock-agent',
  agentName: 'Bilal Ahmed',
  agentPhone: '03010000000',
} as const;
/** Has the visits that have already started, so the first agent's day is as in the design. */
const secondAgent = {
  agentId: 'mock-agent-2',
  agentName: 'Kamran Ali',
  agentPhone: '03090000000',
} as const;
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
function getGalaxyA12(now: Date): Submission {
  const submittedDay = getDay(now, -3);
  const today = getDay(now, 0);
  // The design's times, once they have passed. Earlier in the day, a few minutes ago.
  const hasPassed = new Date(atTime(today, '11:42')) <= now;
  const sentAt = hasPassed ? atTime(today, '11:42') : minutesAgo(now, 5);
  const startedAt = hasPassed ? atTime(today, '11:30') : minutesAgo(now, 17);
  return {
    id: 'mock-submission-20418',
    reference: 'EV-20418',
    status: 'pickupScheduled',
    createdAt: atTime(submittedDay, '18:10'),
    updatedAt: sentAt,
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
      ratesUpdatedAt: atTime(submittedDay, '09:00'),
      createdAt: atTime(submittedDay, '18:12'),
      expiresAt: atTime(getDay(now, -1), '18:12'),
      acceptedAt: atTime(submittedDay, '18:24'),
    },
    revisedOffer: {
      id: 'mock-revised-20418',
      amount: 1050,
      deductions: [{ label: 'Cracked back cover', finding: 'a cracked back', amount: -200 }],
      reason: 'The back cover is cracked near the camera. It was not visible in your photos.',
      evidencePhotos: [require('./photos/galaxy-a12-evidence.jpg')],
      decision: 'pending',
      sentAt,
    },
    pickup: {
      date: today,
      timeWindow: '11 am–1 pm',
      ...place,
      ...secondAgent,
      verificationStartedAt: startedAt,
    },
    statusHistory: [
      { status: 'submitted', at: atTime(submittedDay, '18:10') },
      { status: 'offerAccepted', at: atTime(submittedDay, '18:24') },
      { status: 'pickupScheduled', at: atTime(submittedDay, '18:31') },
    ],
  };
}

function getPastSubmissions(now: Date): Submission[] {
  const at = (days: number, time: string) => atTime(getDay(now, days), time);
  return [
    paidSubmission({
      number: 20377,
      damage: 'Worn keyboard',
      device: pavilion,
      photo: pavilionPhoto,
      amount: 9400,
      transferReference: 'EVT-771204',
      submittedAt: at(-25, '15:00'),
      acceptedAt: at(-25, '15:20'),
      scheduledAt: at(-24, '10:00'),
      pickupDate: getPickupDate(now, -21),
      verifiedAt: '14:40',
      paidAt: '16:05',
    }),
    paidSubmission({
      number: 20341,
      device: hot10,
      photo: hot10Photo,
      amount: 980,
      transferReference: 'EVT-768930',
      submittedAt: at(-38, '15:00'),
      acceptedAt: at(-38, '15:20'),
      scheduledAt: at(-37, '10:00'),
      pickupDate: getPickupDate(now, -35),
      verifiedAt: '15:30',
      paidAt: '17:20',
    }),
    declinedSubmission({
      number: 20298,
      damage: 'Scratched screen',
      device: tabM8,
      photo: tabM8Photo,
      amount: 1600,
      reason: 'I will repair it',
      submittedAt: at(-54, '15:00'),
      declinedAt: at(-54, '15:20'),
    }),
    paidSubmission({
      number: 20219,
      damage: 'Dented corner',
      device: tabA7,
      photo: tabA7Photo,
      amount: 2300,
      transferReference: 'EVT-754418',
      submittedAt: at(-83, '15:00'),
      acceptedAt: at(-83, '15:20'),
      scheduledAt: at(-82, '10:00'),
      pickupDate: getPickupDate(now, -80),
      verifiedAt: '15:30',
      paidAt: '17:00',
    }),
    paidSubmission({
      number: 20106,
      damage: 'Broken hinge',
      device: inspiron,
      photo: inspironPhoto,
      amount: 7800,
      transferReference: 'EVT-741052',
      submittedAt: at(-126, '15:00'),
      acceptedAt: at(-126, '15:20'),
      scheduledAt: at(-124, '10:00'),
      pickupDate: getPickupDate(now, -122),
      verifiedAt: '15:30',
      paidAt: '17:00',
    }),
    declinedSubmission({
      number: 20088,
      damage: 'Weak battery',
      device: oppoA54,
      photo: oppoPhoto,
      amount: 1150,
      reason: 'Price is too low',
      submittedAt: at(-134, '15:00'),
      declinedAt: at(-134, '15:20'),
    }),
  ];
}

type CreatedSubmission = { accountId: string; draftId: string; submission: Submission };

/** Kept in memory, so they are lost when the app reloads. */
let created: CreatedSubmission[] = [];

/** The latest version of every submission that changed after it was created. */
const saved = new Map<string, Submission>();
/** The account of every submission that was read, which always happens before a change. */
const owners = new Map<string, string>();

export function saveSubmission(submission: Submission): Submission {
  saved.set(submission.id, submission);
  const owner = owners.get(submission.id);
  const turnedOff = owner === undefined ? undefined : findById(owner)?.turnedOff;
  recordNotifications(submission, { turnedOff });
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
    ...findSamples(accountId, now),
  ].map((submission) => {
    owners.set(submission.id, accountId);
    const latest = saved.get(submission.id);
    if (!latest) recordNotifications(submission, { isSample: true });
    return closeIfExpired(latest ?? submission, now);
  });
}

/** A revised offer that was not answered in time closes the submission. There is no charge. */
function closeIfExpired(submission: Submission, now: Date): Submission {
  const at = submission.revisedOffer?.expiresAt;
  if (!at || !isWaitingForApproval(submission) || new Date(at) > now) return submission;
  return saveSubmission({
    ...submission,
    status: 'cancelled',
    cancelled: { at, reason: 'offerExpired' },
    updatedAt: at,
    statusHistory: [...submission.statusHistory, { status: 'cancelled', at }],
  });
}

/** Undefined when it does not exist or belongs to another account. */
export function findSubmission(accountId: string, id: string, now: Date): Submission | undefined {
  return findSubmissionsOf(accountId, now).find((submission) => submission.id === id);
}

/** Every visit that is assigned to one agent, with its customer. */
export function findVisitsOf(
  agentId: string,
  now: Date,
): { customer: MockAccount; submission: Submission }[] {
  return getAccounts().flatMap((customer) =>
    findSubmissionsOf(customer.id, now)
      .filter(({ pickup }) => pickup?.agentId === agentId)
      .map((submission) => ({ customer, submission })),
  );
}

/** The samples of each account, made once a day so that their times do not move. */
const samples = new Map<string, { date: IsoDate; submissions: Submission[] }>();

/** On a new day they are made again around it. What the user changed stays as it is. */
function findSamples(accountId: string, now: Date): Submission[] {
  const date = toIsoDate(now);
  const current = samples.get(accountId);
  if (current?.date === date) return current.submissions;
  const submissions = createSamples(accountId, now);
  samples.set(accountId, { date, submissions });
  if (current) {
    for (const submission of submissions) {
      if (!saved.has(submission.id)) renewSampleNotifications(submission);
    }
  }
  return submissions;
}

function createSamples(accountId: string, now: Date): Submission[] {
  switch (accountId) {
    case 'mock-consumer':
      return [getGalaxyA12(now), ...getPastSubmissions(now)];
    case 'mock-past':
      return [
        declinedSubmission({
          number: 20402,
          device: oppoA54,
          photo: oppoPhoto,
          amount: 1150,
          reason: 'Price is too low',
          submittedAt: atTime(getDay(now, -13), '15:00'),
          declinedAt: atTime(getDay(now, -13), '15:20'),
        }),
      ];
    case 'mock-several':
      return getSeveralWithAction(now);
    case 'mock-newest':
      return getSeveralWithoutAction(now);
    case 'mock-statuses':
      return getEveryStatus(now);
    case 'mock-homeerror':
      return [activeSubmission(20431, tabA7, tabA7Photo, [['submitted', hoursFrom(now, -2)]])];
    default:
      return createVisits(accountId, now);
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
  samples.clear();
  resetMockNotifications();
  resetVisitRecords();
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
      offer: { ...createOffer(20425, 7800, hoursFrom(now, -29.5)), acceptedAt: hoursFrom(now, -29) },
      pickup: { date: getPickupDate(now, 2), timeWindow: '2–4 pm', ...place, ...sampleAgent },
    },
    {
      ...activeSubmission(20421, hot10, hot10Photo, [
        ['submitted', hoursFrom(now, -40)],
        ['underReview', hoursFrom(now, -39)],
      ]),
      offer: createOffer(20421, 980, hoursFrom(now, -20)),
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
      offer: createOffer(20417, 980, hoursFrom(now, -118)),
      review: { ...hot10Review, at: hoursFrom(now, -118) },
    },
    activeSubmission(20430, tabA7, tabA7Photo, [
      ['submitted', hoursFrom(now, -5)],
      ['underReview', hoursFrom(now, -4)],
    ]),
  ];
}

/** One submission for each version of the details. Nothing here needs an answer. */
function getEveryStatus(now: Date): Submission[] {
  const at = (hours: number) => hoursFrom(now, hours);
  const on = (days: number, time: string) => atTime(getDay(now, days), time);
  const declinedDay = getPickupDate(now, -15);
  const accept = (number: number, amount: Pkr, hours: number): Offer => ({
    ...createOffer(number, amount, at(hours - 0.5)),
    acceptedAt: at(hours),
  });
  const pickup = (days: number): Pickup => ({
    date: getPickupDate(now, days),
    timeWindow: '2–4 pm',
    ...place,
    phone: '03080000000',
  });
  const scheduled: [SubmissionStatus, IsoDateTime][] = [
    ['submitted', at(-50)],
    ['offerAccepted', at(-49)],
    ['pickupScheduled', at(-48)],
  ];
  const revisedOffer: RevisedOffer = {
    id: 'mock-revised-sample',
    amount: 780,
    deductions: [{ label: 'Cracked back cover', finding: 'a cracked back', amount: -200 }],
    reason: 'The back cover is cracked. It was not visible in your photos.',
    evidencePhotos: [require('./photos/galaxy-a12-evidence.jpg')],
    decision: 'approved',
    sentAt: minutesAgo(now, 60),
    answeredAt: minutesAgo(now, 54),
  };
  return [
    {
      ...activeSubmission(20401, oppoA54, oppoPhoto, [
        ['submitted', at(-3)],
        ['underReview', at(-2)],
      ]),
      reviewReason: 'requested',
    },
    {
      ...activeSubmission(20400, tabM8, tabM8Photo, scheduled),
      offer: accept(20400, 1600, -49),
      pickup: pickup(3),
    },
    {
      ...activeSubmission(20399, pavilion, pavilionPhoto, scheduled),
      assessment: createAssessment(20399, 'Worn keyboard'),
      offer: accept(20399, 9400, -49),
      pickup: { ...pickup(2), ...secondAgent },
    },
    {
      ...activeSubmission(20398, inspiron, inspironPhoto, scheduled),
      assessment: createAssessment(20398, 'Broken hinge'),
      offer: accept(20398, 7800, -49),
      pickup: { ...pickup(0), ...secondAgent, verificationStartedAt: minutesAgo(now, 12) },
    },
    {
      ...activeSubmission(20397, hot10, hot10Photo, scheduled),
      offer: accept(20397, 980, -49),
      revisedOffer,
      pickup: { ...pickup(0), ...secondAgent, verificationStartedAt: minutesAgo(now, 72) },
    },
    {
      ...activeSubmission(20396, tabA7, tabA7Photo, [...scheduled, ['deviceVerified', minutesAgo(now, 60)]]),
      assessment: createAssessment(20396, 'Dented corner'),
      offer: accept(20396, 2300, -49),
      pickup: { ...pickup(0), ...secondAgent, verificationStartedAt: minutesAgo(now, 90) },
    },
    paidSubmission({
      number: 20395,
      damage: 'Cracked screen',
      device: galaxyA12,
      photo: galaxyA12Photo,
      amount: 1250,
      transferReference: 'EVT-770118',
      submittedAt: on(-10, '15:00'),
      acceptedAt: on(-10, '15:20'),
      scheduledAt: on(-10, '16:00'),
      pickupDate: getPickupDate(now, -8),
      verifiedAt: '14:40',
      paidAt: '16:05',
    }),
    declinedSubmission({
      number: 20394,
      damage: 'Broken hinge',
      device: inspiron,
      photo: inspironPhoto,
      amount: 7800,
      reason: 'Price is too low',
      submittedAt: on(-12, '15:00'),
      declinedAt: on(-12, '15:20'),
    }),
    {
      ...activeSubmission(20393, hot10, hot10Photo, [
        ['submitted', on(-17, '15:00')],
        ['offerAccepted', on(-17, '15:20')],
        ['pickupScheduled', on(-17, '16:00')],
        ['declined', atTime(declinedDay, '14:35')],
      ]),
      offer: {
        ...createOffer(20393, 980, on(-17, '15:02')),
        acceptedAt: on(-17, '15:20'),
      },
      revisedOffer: {
        ...revisedOffer,
        decision: 'declined',
        sentAt: atTime(declinedDay, '14:20'),
        answeredAt: atTime(declinedDay, '14:35'),
      },
      pickup: {
        ...pickup(-15),
        ...secondAgent,
        verificationStartedAt: atTime(declinedDay, '14:10'),
      },
      declined: { at: atTime(declinedDay, '14:35'), offer: 'revised' },
    },
    {
      ...activeSubmission(20392, tabA7, tabA7Photo, [
        ['submitted', on(-21, '15:00')],
        ['offerAccepted', on(-21, '15:20')],
        ['pickupScheduled', on(-21, '16:00')],
        ['cancelled', on(-21, '18:00')],
      ]),
      offer: {
        ...createOffer(20392, 2300, on(-21, '15:02')),
        acceptedAt: on(-21, '15:20'),
      },
      pickup: pickup(-19),
      cancelled: { at: on(-21, '18:00') },
    },
  ];
}

type PastInput = {
  number: number;
  damage?: string;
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
    pickupDate: IsoDate;
    /** Times on the pickup day, such as "14:40". */
    verifiedAt: string;
    paidAt: string;
  },
): Submission {
  const verifiedAt = atTime(input.pickupDate, input.verifiedAt);
  const paidAt = atTime(input.pickupDate, input.paidAt);
  return {
    ...activeSubmission(input.number, input.device, input.photo, [
      ['submitted', input.submittedAt],
      ['offerAccepted', input.acceptedAt],
      ['pickupScheduled', input.scheduledAt],
      ['deviceVerified', verifiedAt],
      ['paid', paidAt],
    ]),
    assessment: createAssessment(input.number, input.damage),
    offer: { ...createOffer(input.number, input.amount, getOfferTime(input.submittedAt)), acceptedAt: input.acceptedAt },
    pickup: { date: input.pickupDate, timeWindow: '2–4 pm', ...place, ...sampleAgent },
    payment: {
      amount: input.amount,
      paidAt,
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
    assessment: createAssessment(input.number, input.damage),
    offer: createOffer(input.number, input.amount, getOfferTime(input.submittedAt)),
    declined: { at: input.declinedAt, reason: input.reason, offer: 'first' },
  };
}

/** Two minutes after submitting, like the Galaxy A12. */
function getOfferTime(submittedAt: IsoDateTime): IsoDateTime {
  return hoursFrom(new Date(submittedAt), 2 / 60);
}
