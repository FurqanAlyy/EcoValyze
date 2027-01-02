import { tokenStore } from '@/auth/tokenStore';
import type { Submission } from '@/types/submission';
import { getSubmissionProgress, sortActiveSubmissions } from '@/utils/submissions';

import { resetMockAccounts } from '../mock/accounts';
import { resetMockAssessments } from '../mock/assessments';
import { completeReview } from '../mock/offers';
import { getNextReview, setNextReview, setNextUpload } from '../mock/options';
import { refuseDevice, requestPhotos } from '../mock/reviews';
import { findSubmission, resetMockSubmissions } from '../mock/submissions';
import { getNotifications, getUnreadCount } from '../notifications';
import { askAssistant } from '../assistant';
import { getSubmissionDetails, getSubmissions, replacePhotos } from '../submissions';

/** Under review in the "statuses" account. */
const id = 'mock-submission-20401';
const reason = 'The photos are blurred. House 9, 0300 1234567.';
const notAllowed = { ok: false, error: 'notAllowed' };

const logInAs = (name: string) => tokenStore.save(`mock-session:mock-${name}`);
const read = (submissionId = id) =>
  findSubmission('mock-statuses', submissionId, new Date()) as Submission;
const askForPhotos = (why = reason) => requestPhotos(read(), why, new Date());
const send = (draftId = 'retake-1', submissionId = id) =>
  replacePhotos({
    submissionId,
    draftId,
    photos: [{ type: 'front', image: { uri: `file:///${draftId}.jpg` } }],
    noVisibleDamage: true,
  });
async function unwrap<T>(result: Promise<{ ok: true; data: T } | { ok: false; error: string }>) {
  const value = await result;
  if (!value.ok) throw new Error(value.error);
  return value.data;
}
const findNotifications = async (title: string) =>
  (await unwrap(getNotifications())).items.filter((item) => item.title === title);

beforeEach(async () => {
  jest.useFakeTimers({
    now: new Date('2027-01-04T05:00:00Z'),
    doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick'],
  });
  resetMockAccounts();
  resetMockSubmissions();
  resetMockAssessments();
  setNextReview('waits');
  setNextUpload('works');
  await logInAs('statuses');
});
afterEach(() => jest.useRealTimers());

describe('new photos', () => {
  test('without a request, photos under review cannot be replaced', async () => {
    const before = read();
    expect(await send()).toEqual(notAllowed);
    expect(read()).toEqual(before);
  });

  test('a request keeps the status and needs action', async () => {
    const before = read();
    askForPhotos();
    const { status, photoRequest, statusHistory } = read();
    expect(status).toBe('underReview');
    expect(photoRequest?.reason).toBe(reason);
    expect(statusHistory).toEqual(before.statusHistory);
    const list = await unwrap(getSubmissions());
    const [first] = sortActiveSubmissions(list);
    expect(first.id).toBe(id);
    expect(getSubmissionProgress(first)).toMatchObject({
      title: 'New photos needed',
      needsAction: true,
    });
  });

  test('sending them closes the request, keeps the reference and runs no check', async () => {
    const before = read();
    askForPhotos();
    await unwrap(send());
    const after = read();
    expect(after).toMatchObject({ status: 'underReview', reference: before.reference });
    expect(after.photoRequest).toBeUndefined();
    expect(after.photos[0].image).toEqual({ uri: 'file:///retake-1.jpg' });
    expect(after.assessment).toEqual(before.assessment);
    expect(await send('retake-2')).toEqual(notAllowed);
    expect(read().photos).toEqual(after.photos);
  });

  test('a lost reply can be sent again, and changes nothing twice', async () => {
    askForPhotos();
    setNextUpload('replyLost');
    expect(await send()).toEqual({ ok: false, error: 'network' });
    const saved = read();
    expect(await send()).toEqual({ ok: true, data: { id } });
    expect(read()).toEqual(saved);
  });

  test('a failed upload keeps the request', async () => {
    askForPhotos();
    setNextUpload('fails');
    expect(await send()).toEqual({ ok: false, error: 'network' });
    expect(read().photoRequest?.reason).toBe(reason);
  });

  test('a second request works, and each has one notification without the reason', async () => {
    askForPhotos();
    askForPhotos('Asked again while the first is open');
    expect(read().photoRequest?.reason).toBe(reason);
    await unwrap(send());
    jest.setSystemTime(Date.now() + 60_000);
    askForPhotos('Still blurred');
    expect(read().photoRequest?.reason).toBe('Still blurred');
    await unwrap(send('retake-2'));
    const sent = await findNotifications('New photos needed');
    expect(sent).toHaveLength(2);
    for (const { text, read: isRead } of sent) {
      expect(text).toBe('Open your Oppo A54 to see why and retake the photos.');
      expect(isRead).toBe(false);
    }
  });

  test('an offer closes an open request', () => {
    askForPhotos();
    const model = { id: 'galaxy-a12', category: 'smartphone', brand: 'Samsung', name: 'Galaxy A12' } as const;
    completeReview(read(), { model, visibleDamage: [], undamagedParts: [] }, new Date());
    expect(read().photoRequest).toBeUndefined();
    expect(read().offer).toBeDefined();
  });

  test('another user cannot see the request or send photos', async () => {
    askForPhotos();
    await logInAs('consumer');
    expect(await send()).toEqual({ ok: false, error: 'notFound' });
    expect(await getSubmissionDetails(id)).toEqual({ ok: false, error: 'notFound' });
    expect(await findNotifications('New photos needed')).toEqual([]);
    expect(read().photoRequest).toBeDefined();
  });
});

describe('no offer', () => {
  test('the status becomes Declined with our reason, and nothing else can change it', async () => {
    askForPhotos();
    refuseDevice(read(), 'We do not buy this model yet.', new Date());
    const refused = read();
    expect(refused).toMatchObject({
      status: 'declined',
      declined: { reason: 'We do not buy this model yet.', offer: 'none' },
    });
    expect(refused.photoRequest).toBeUndefined();
    expect(refused.statusHistory.map(({ status }) => status)).toEqual([
      'submitted',
      'underReview',
      'declined',
    ]);
    expect(await send()).toEqual(notAllowed);
    expect(askForPhotos()).toBe(refused);
  });

  test('the customer is told, and the assistant does not blame them', async () => {
    refuseDevice(read(), reason, new Date());
    const [told, ...others] = await findNotifications('We cannot make an offer');
    expect(others).toEqual([]);
    expect(told.text).toBe(
      'Open your Oppo A54 to see why. You keep your phone and there is no charge.',
    );
    for (const question of ['What is the price?', 'Why was it damaged?', 'When is the pickup?']) {
      const answer = JSON.stringify(await unwrap(askAssistant({ submissionId: id, question })));
      expect(answer).toContain('We could not make an offer for your Oppo A54');
      expect(answer).not.toMatch(/You declined|House 9/);
    }
  });

  test('a device with another status cannot be refused or asked for photos', () => {
    for (const number of [20400, 20397, 20396, 20395, 20394, 20392]) {
      const other = read(`mock-submission-${number}`);
      expect(refuseDevice(other, reason, new Date())).toBe(other);
      expect(requestPhotos(other, reason, new Date())).toBe(other);
    }
  });
});

describe('the test option', () => {
  test('applies once to the newest device under review, and the bell knows at once', async () => {
    setNextReview('asksForPhotos');
    const before = await unwrap(getUnreadCount());
    expect(before).toBe(1);
    expect(getNextReview()).toBe('waits');
    expect(read().photoRequest?.reason).toBe(
      'The photos are blurred. Please take them again in good light.',
    );
  });

  test('waits when nothing is under review', async () => {
    setNextReview('noOffer');
    await logInAs('consumer');
    await unwrap(getSubmissions());
    expect(getNextReview()).toBe('noOffer');
  });
});
