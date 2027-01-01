import { findSubmissionsOf } from '@/api/mock/submissions';
import type { Assessment, Offer, ListedSubmission, RevisedOffer } from '@/types/submission';

import {
  getAgreedPrice,
  getDeviceName,
  getNextScreen,
  getSubmissionProgress,
  isActive,
  sortActiveSubmissions,
  sortPastSubmissions,
} from '../submissions';

const now = new Date('2027-01-02T12:00:00+05:00');
const [galaxy, ...past] = findSubmissionsOf('mock-consumer', now).map((submission) => ({
  ...submission,
  offerExpired: false,
}));
const revisedOffer = galaxy.revisedOffer as RevisedOffer;
const openOffer: Offer = {
  ...(galaxy.offer as Offer),
  acceptedAt: undefined,
  expiresAt: '2027-01-02T12:00:01+05:00',
};

/** The Galaxy A12 with no offer, so each test adds only what it needs. */
function make(changes: Partial<ListedSubmission>): ListedSubmission {
  return {
    id: 'test',
    reference: galaxy.reference,
    createdAt: galaxy.createdAt,
    updatedAt: galaxy.updatedAt,
    device: galaxy.device,
    photos: galaxy.photos,
    statusHistory: [],
    status: 'submitted',
    offerExpired: false,
    ...changes,
  };
}

describe('revised offer', () => {
  test('pending: the saved status stays Pickup scheduled and the original price is shown', () => {
    expect(galaxy.status).toBe('pickupScheduled');
    expect(getSubmissionProgress(galaxy)).toEqual({
      title: 'Device verified',
      detail: 'Waiting for your decision',
      completedSteps: 4,
      needsAction: true,
    });
    expect(getAgreedPrice(galaxy)).toBe(1250);
  });

  test('approved: the revised price is agreed and the original offer is kept', () => {
    const approved: ListedSubmission = {
      ...galaxy,
      revisedOffer: { ...revisedOffer, decision: 'approved' },
    };
    expect(getAgreedPrice(approved)).toBe(1050);
    expect(approved.offer?.amount).toBe(1250);
    expect(getSubmissionProgress(approved)).toMatchObject({
      title: 'Revised offer approved',
      needsAction: false,
    });
    for (const status of ['deviceVerified', 'paid'] as const) {
      expect(getAgreedPrice({ ...approved, status })).toBe(1050);
    }
  });

  test('declined: the submission is finished and the original price stays', () => {
    const declined: ListedSubmission = {
      ...galaxy,
      status: 'declined',
      revisedOffer: { ...revisedOffer, decision: 'declined' },
      declined: { at: '2027-01-02T11:50:00+05:00', offer: 'revised' },
    };
    expect(isActive(declined)).toBe(false);
    expect(getSubmissionProgress(declined).needsAction).toBe(false);
    expect(getAgreedPrice(declined)).toBe(1250);
  });
});

describe('displayed progress', () => {
  test.each([
    ['submitted', undefined, 'Submitted', 'Next: we review your device', 1, false],
    ['underReview', undefined, 'Under review', 'Next: we send you an offer', 1, false],
    ['underReview', openOffer, 'Offer ready', 'Next: accept or decline your offer', 1, true],
    ['offerAccepted', openOffer, 'Offer accepted', 'Next: schedule your pickup', 2, true],
    ['pickupScheduled', openOffer, 'Pickup scheduled', 'Next: the agent checks your device', 3, false],
    ['deviceVerified', openOffer, 'Device verified', 'Next: we send your payment', 4, false],
  ] as const)('%s', (status, offer, title, detail, completedSteps, needsAction) => {
    expect(getSubmissionProgress(make({ status, offer }))).toEqual({
      title,
      detail,
      completedSteps,
      needsAction,
    });
  });

  test('an offer that the server calls expired does not need action', () => {
    const expired = make({ status: 'underReview', offer: openOffer, offerExpired: true });
    expect(getSubmissionProgress(expired)).toEqual({
      title: 'Offer expired',
      detail: 'Next: value it again for a new offer',
      completedSteps: 1,
      needsAction: false,
    });
  });
});

describe('an assessed submission', () => {
  const chosenModel = (galaxy.assessment as Assessment).suggestion?.model;
  const assess = (changes: Partial<Assessment>) =>
    make({ assessment: { ...(galaxy.assessment as Assessment), ...changes } });

  test.each([
    [{ status: 'running' }, 'We are checking your photos', false, 'checking'],
    [{ status: 'identified' }, 'Next: see your result', true, 'result'],
    [{ status: 'notIdentified' }, 'Next: choose the model', true, 'result'],
    [{ status: 'notIdentified', chosenModel }, 'Next: see your result', true, 'result'],
    [{ status: 'failed' }, 'Next: try the check again', true, 'checking'],
  ] as const)('%j', (changes, detail, needsAction, nextScreen) => {
    const submission = assess(changes);
    expect(getSubmissionProgress(submission)).toEqual({
      title: 'Submitted',
      detail,
      completedSteps: 1,
      needsAction,
    });
    expect(getNextScreen(submission)).toBe(nextScreen);
    expect(getNextScreen({ ...submission, status: 'underReview' })).toBe('details');
  });
});

describe('order', () => {
  const at = (day: number) => `2026-12-${day}T12:00:00+05:00`;
  const ids = (submissions: ListedSubmission[]) => submissions.map(({ id }) => id);

  test('needs action first, revised offers before the rest, then the newest', () => {
    const sorted = sortActiveSubmissions(
      [
        make({ id: 'old', createdAt: at(11) }),
        make({ id: 'expired', createdAt: at(12), status: 'underReview', offer: openOffer, offerExpired: true }),
        make({ id: 'accepted', createdAt: at(15), status: 'offerAccepted' }),
        make({ id: 'offer', createdAt: at(14), status: 'underReview', offer: openOffer }),
        { ...galaxy, id: 'revised', createdAt: at(10) },
        make({ id: 'newest', createdAt: at(30) }),
        ...past,
      ],
    );
    expect(ids(sorted)).toEqual(['revised', 'offer', 'accepted', 'newest', 'expired', 'old']);
  });

  test('past submissions start with the one finished last', () => {
    expect(
      sortPastSubmissions([...past].reverse().concat(galaxy)).map(({ device }) => device.model),
    ).toEqual(['Pavilion 15', 'Hot 10', 'Tab M8', 'Galaxy Tab A7', 'Inspiron 15', 'A54']);
  });
});

test('a device without a known model still has a name', () => {
  const device = { category: 'smartphone', storage: 'notSure', powersOn: 'notSure' } as const;
  expect(getDeviceName({ ...device, brand: 'Samsung', model: 'Galaxy A12' })).toBe(
    'Samsung Galaxy A12',
  );
  expect(getDeviceName({ ...device, brand: 'Samsung' })).toBe('Samsung smartphone');
  expect(getDeviceName(device)).toBe('Smartphone');
});
