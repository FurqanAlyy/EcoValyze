import { tokenStore } from '@/auth/tokenStore';
import type { DeviceCategory, Submission } from '@/types/submission';
import { addsUp } from '@/utils/offers';

import { chooseModel, requestManualReview, startAssessment } from '../assessments';
import { resetMockAssessments } from '../mock/assessments';
import { findModels } from '../mock/models';
import {
  completeReview,
  getSampleRates,
  resetMockOffers,
  setMockRates,
  type MockRates,
} from '../mock/offers';
import { setNextAssessment, setNextOffer, type NextAssessment } from '../mock/options';
import { findSubmission, resetMockSubmissions, saveSubmission } from '../mock/submissions';
import { acceptOffer, declineOffer, getNewOffer, getOffer, reportWrongOffer } from '../offers';
import { createSubmission, getSubmissions } from '../submissions';

/** Saturday, 10 am in Pakistan. */
const start = new Date('2027-01-02T05:00:00Z');
const hour = 60 * 60 * 1000;
const passHours = (hours: number) => jest.setSystemTime(Date.now() + hours * hour);
const read = (id: string) => findSubmission('mock-empty', id, new Date()) as Submission;
const fromNow = (hours: number) => new Date(Date.now() + hours * hour).toISOString();

async function unwrap<T>(result: Promise<{ ok: true; data: T } | { ok: false; error: string }>) {
  const value = await result;
  if (!value.ok) throw new Error(value.error);
  return value.data;
}
async function createAssessed(
  category: DeviceCategory = 'smartphone',
  outcome: NextAssessment = 'identified',
): Promise<string> {
  const { id } = await unwrap(
    createSubmission({
      draftId: `${category}-${outcome}`,
      device: { category, storage: 'notSure', powersOn: 'yes' },
      photos: [{ type: 'front', image: { uri: 'file:///front.jpg' } }],
      noVisibleDamage: false,
    }),
  );
  setNextAssessment(outcome);
  await unwrap(startAssessment(id));
  jest.setSystemTime(Date.now() + 8000);
  await unwrap(getSubmissions());
  return id;
}
const offerOf = async (id: string) => {
  const { offer } = (await unwrap(getOffer(id))).submission;
  if (!offer) throw new Error('No offer');
  return offer;
};
const withRates = (change: (rates: MockRates) => MockRates) =>
  setMockRates(change(getSampleRates(new Date())));

beforeEach(async () => {
  jest.useFakeTimers({
    now: start,
    doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick'],
  });
  resetMockSubmissions();
  resetMockAssessments();
  resetMockOffers();
  setNextAssessment('identified');
  setNextOffer('works');
  await tokenStore.save('mock-session:mock-empty');
});
afterEach(() => jest.useRealTimers());

describe('the price', () => {
  test('each device type has its own offer, and every breakdown adds up', async () => {
    const amounts: number[] = [];
    for (const category of ['smartphone', 'tablet', 'laptop'] as const) {
      const id = await createAssessed(category);
      for (const model of findModels(category)) {
        await unwrap(chooseModel(id, model.id, { cancelOffer: true }));
        expect(addsUp(await offerOf(id))).toBe(true);
      }
      await unwrap(chooseModel(id, findModels(category)[0].id, { cancelOffer: true }));
      amounts.push((await offerOf(id)).amount);
    }
    expect(amounts).toEqual([1250, 2300, 9400]);
  });

  test('is valid for 48 hours from the first time it is opened, and then stays the same', async () => {
    const id = await createAssessed();
    passHours(5);
    const offer = await offerOf(id);
    expect(offer.createdAt).toBe(fromNow(0));
    expect(offer.expiresAt).toBe(fromNow(48));
    passHours(1);
    expect(await offerOf(id)).toEqual(offer);
  });

  test('a device without a model has no offer', async () => {
    const id = await createAssessed('smartphone', 'notIdentified');
    expect(await getOffer(id)).toEqual({ ok: false, error: 'notAllowed' });
    await unwrap(chooseModel(id, 'a54'));
    expect((await offerOf(id)).amount).toBeGreaterThan(0);
  });
});

describe('no correct price goes to manual review', () => {
  const expectReview = async (id: string) => {
    const { submission } = await unwrap(getOffer(id));
    expect(submission).toMatchObject({ status: 'underReview', reviewReason: 'noPrice' });
    expect(submission.offer).toBeUndefined();
  };

  test('rates are missing', async () => {
    const id = await createAssessed();
    setMockRates(null);
    await expectReview(id);
  });

  test('rates are older than 7 days, but not at exactly 7 days', async () => {
    const id = await createAssessed();
    withRates((rates) => ({ ...rates, updatedAt: fromNow(-7 * 24) }));
    expect((await offerOf(id)).amount).toBe(1250);
    const other = await createAssessed('tablet');
    withRates((rates) => ({ ...rates, updatedAt: fromNow(-7 * 24 - 0.01) }));
    await expectReview(other);
  });

  test('the parts do not add up to whole rupees', async () => {
    const id = await createAssessed();
    withRates((rates) => ({
      ...rates,
      devices: { ...rates.devices, smartphone: { ...rates.devices.smartphone, margin: 120.5 } },
    }));
    await expectReview(id);
  });

  test('a saved offer that is wrong is not returned or accepted', async () => {
    const id = await createAssessed();
    const offer = await offerOf(id);
    saveSubmission({ ...read(id), offer: { ...offer, amount: 1251 } });
    expect(await acceptOffer(id, offer.id)).toEqual({ ok: false, error: 'notAllowed' });
    await expectReview(id);
  });

  test('the app can report a wrong offer, also after a review', async () => {
    const id = await createAssessed();
    await offerOf(id);
    saveSubmission({ ...read(id), status: 'underReview' });
    expect(await unwrap(reportWrongOffer(id))).toMatchObject({
      status: 'underReview',
      offer: undefined,
      reviewReason: 'noPrice',
    });
  });
});

describe('accepting', () => {
  test('saves the price and time once, and later rates do not change it', async () => {
    const id = await createAssessed();
    const offer = await offerOf(id);
    passHours(1);
    const accepted = await unwrap(acceptOffer(id, offer.id));
    expect(accepted.status).toBe('offerAccepted');
    expect(accepted.offer).toEqual({ ...offer, acceptedAt: fromNow(0) });
    withRates((rates) => ({
      ...rates,
      devices: { ...rates.devices, smartphone: { ...rates.devices.smartphone, materials: 9000 } },
    }));
    passHours(100);
    expect(await unwrap(acceptOffer(id, offer.id))).toEqual(accepted);
    expect((await unwrap(getOffer(id))).submission).toEqual(accepted);
    expect(accepted.statusHistory.filter(({ status }) => status === 'offerAccepted')).toHaveLength(1);
  });

  test('an expired offer is refused at the exact time', async () => {
    const id = await createAssessed();
    const offer = await offerOf(id);
    passHours(48);
    expect(await acceptOffer(id, offer.id)).toEqual({ ok: false, error: 'offerExpired' });
    expect(read(id).status).toBe('submitted');
    expect((await unwrap(getOffer(id))).expired).toBe(true);
  });

  test('an offer that was replaced is refused', async () => {
    const id = await createAssessed();
    const old = await offerOf(id);
    passHours(49);
    await unwrap(getNewOffer(id));
    expect(await acceptOffer(id, old.id)).toEqual({ ok: false, error: 'notAllowed' });
  });

  test('another user cannot read or answer it', async () => {
    const id = await createAssessed();
    const offer = await offerOf(id);
    await tokenStore.save('mock-session:mock-past');
    const notFound = { ok: false, error: 'notFound' };
    expect(await getOffer(id)).toEqual(notFound);
    expect(await acceptOffer(id, offer.id)).toEqual(notFound);
    expect(await declineOffer(id, offer.id)).toEqual(notFound);
  });
});

describe('a new offer', () => {
  test('replaces an expired one at today’s rates, and keeps an open one', async () => {
    const id = await createAssessed();
    const old = await offerOf(id);
    expect((await unwrap(getNewOffer(id))).submission.offer).toEqual(old);
    passHours(49);
    withRates((rates) => ({
      ...rates,
      devices: { ...rates.devices, smartphone: { ...rates.devices.smartphone, materials: 2000 } },
    }));
    const { submission, expired } = await unwrap(getNewOffer(id));
    expect(expired).toBe(false);
    expect(submission.offer).toMatchObject({ amount: 1350, expiresAt: fromNow(48) });
    expect(submission.offer?.id).not.toBe(old.id);
    expect(submission.reference).toBe(read(id).reference);
    expect((await unwrap(getNewOffer(id))).submission.offer).toEqual(submission.offer);
  });
});

describe('after a manual review', () => {
  const confirmed = {
    model: findModels('smartphone')[1],
    visibleDamage: [{ title: 'Cracked screen', detail: 'Top' }],
    undamagedParts: [],
  };
  async function createReviewed() {
    const id = await createAssessed('smartphone', 'notIdentified');
    await unwrap(requestManualReview(id));
    passHours(30);
    completeReview(read(id), confirmed, new Date());
    return id;
  }
  /** Galaxy A13: 1862 for materials, and one kind of damage. */
  const confirmedAmount = 1862 - 110 - 310 - 120;

  test('the price uses the confirmed values, and the 48 hours start when it is sent', async () => {
    const offer = await offerOf(await createReviewed());
    expect(offer).toMatchObject({
      amount: confirmedAmount,
      createdAt: fromNow(0),
      expiresAt: fromNow(48),
    });
  });

  test('a new offer uses them again, without another review', async () => {
    const id = await createReviewed();
    for (let count = 0; count < 2; count += 1) {
      passHours(49);
      const { submission } = await unwrap(getNewOffer(id));
      expect(submission.offer).toMatchObject({ amount: confirmedAmount, expiresAt: fromNow(48) });
      expect(submission.reviewReason).toBe('requested');
      expect(submission.statusHistory).toHaveLength(2);
    }
  });

  test('missing rates send it to review again, and the confirmed values are kept', async () => {
    const id = await createReviewed();
    passHours(49);
    setMockRates(null);
    const { submission } = await unwrap(getNewOffer(id));
    expect(submission).toMatchObject({ status: 'underReview', reviewReason: 'noPrice' });
    expect(submission.offer).toBeUndefined();
    expect(submission.review?.model).toEqual(confirmed.model);
  });

  test('the offer can be accepted', async () => {
    const id = await createReviewed();
    const offer = await offerOf(id);
    expect((await unwrap(acceptOffer(id, offer.id))).status).toBe('offerAccepted');
  });
});

describe('declining', () => {
  test('saves the reason once and closes the offer', async () => {
    const id = await createAssessed();
    const offer = await offerOf(id);
    const declined = await unwrap(declineOffer(id, offer.id, 'I will repair it'));
    expect(declined).toMatchObject({
      status: 'declined',
      declined: { reason: 'I will repair it', offer: 'first', at: fromNow(0) },
    });
    passHours(1);
    expect(await unwrap(declineOffer(id, offer.id))).toEqual(declined);
    expect(await acceptOffer(id, offer.id)).toEqual({ ok: false, error: 'notAllowed' });
  });

  test('an accepted offer cannot be declined', async () => {
    const id = await createAssessed();
    const offer = await offerOf(id);
    await unwrap(acceptOffer(id, offer.id));
    expect(await declineOffer(id, offer.id)).toEqual({ ok: false, error: 'notAllowed' });
  });
});

test('a manual review also asks before it cancels an open offer', async () => {
  const id = await createAssessed();
  await offerOf(id);
  expect(await requestManualReview(id)).toEqual({ ok: false, error: 'hasOffer', amount: 1250 });
  expect(read(id).status).toBe('submitted');
  expect(await unwrap(requestManualReview(id, { cancelOffer: true }))).toMatchObject({
    status: 'underReview',
    offer: undefined,
  });
});
