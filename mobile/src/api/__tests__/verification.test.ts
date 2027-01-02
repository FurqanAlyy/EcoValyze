import { tokenStore } from '@/auth/tokenStore';
import type { Submission } from '@/types/submission';
import type { CheckAnswers, CheckId } from '@/types/verification';
import { getSubmissionProgress } from '@/utils/submissions';
import { getTimeline } from '@/utils/timeline';

import { getAgentPickup, getAgentProfile, getRoute, getToday, startVerification } from '../agent';
import { askAssistant } from '../assistant';
import { resetMockAccounts } from '../mock/accounts';
import { evaluateAnswers, getChecks } from '../mock/checks';
import { setNextAgent, setNextReply, setNextReview, setNextWait } from '../mock/options';
import { resetMockPickups } from '../mock/pickups';
import { findSubmission, resetMockSubmissions, saveSubmission } from '../mock/submissions';
import { findRecords } from '../mock/visitRecords';
import { getNotifications } from '../notifications';
import { acceptOffer, answerRevisedOffer, getOffer } from '../offers';
import { confirmPickup, getPickupDetails } from '../pickups';
import { getSubmissions } from '../submissions';
import {
  checkForReply,
  closePickup,
  closeVisitWithoutPrice,
  confirmHandover,
  getVisit,
  leaveWithoutReply,
  previewPrice,
  reportNotAvailable,
  sendRevisedOffer,
} from '../verification';

const visit = (number: number) => `mock-submission-2050${number}`;
const nadia = visit(3);
const galaxy = 'mock-submission-20418';
const notAllowed = { ok: false, error: 'notAllowed' };
const invalid = { ok: false, error: 'invalidDetails' };
const ready = { accountsSignedOut: true, cardsRemoved: true };
const photos = [{ uri: 'file:///agent.jpg' }];
const logInAs = (name: string) => tokenStore.save(`mock-session:mock-${name}`);

async function unwrap<T>(result: Promise<{ ok: true; data: T } | { ok: false; error: string }>) {
  const value = await result;
  if (!value.ok) throw new Error(value.error);
  return value.data;
}
const read = (id = nadia, owner = 'visit-3') =>
  findSubmission(`mock-${owner}`, id, new Date()) as Submission;
function answer(submission: Submission, differences: Partial<Record<CheckId, string>> = {}) {
  const answers: CheckAnswers = {};
  for (const { id } of getChecks(submission)) {
    const actualId = differences[id];
    answers[id] = actualId ? { result: 'differs', actualId } : { result: 'match' };
  }
  return answers;
}
const input = (differences?: Partial<Record<CheckId, string>>, notes = '') => ({
  answers: answer(read(), differences),
  photos,
  notes,
});
const sendRevised = (differences: Partial<Record<CheckId, string>> = { back: 'crackedBack' }, requestId = 'one') =>
  sendRevisedOffer(nadia, { ...input(differences), requestId, reason: 'The back is cracked.' });
async function answerAs(decision: 'approved' | 'declined') {
  await logInAs('visit-3');
  await unwrap(answerRevisedOffer(nadia, read().revisedOffer?.id ?? '', { decision }));
  await logInAs('agent');
}

beforeEach(async () => {
  jest.useFakeTimers({
    now: new Date('2027-01-04T05:00:00Z'),
    doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick'],
  });
  resetMockAccounts();
  resetMockSubmissions();
  resetMockPickups();
  setNextAgent('works');
  setNextReply('waits');
  setNextReview('waits');
  setNextWait('full');
  await logInAs('agent');
  await unwrap(startVerification(nadia));
});
afterEach(() => jest.useRealTimers());

describe('the checks', () => {
  const names = (id: string, owner: string) => getChecks(read(id, owner)).map(({ name }) => name);

  test('a phone has the 8 of the design, with what the customer declared', async () => {
    const { checks, step } = await unwrap(getVisit(nadia));
    expect(step).toBe('checking');
    expect(checks.map(({ name, declared }) => [name, declared])).toEqual([
      ['Model', 'Galaxy A12, 64 GB'],
      ['Powers on', 'Yes'],
      ['Screen', 'Cracked, lower left corner'],
      ['Frame', 'Light scratches'],
      ['Back cover', 'No damage'],
      ['Battery', 'Assumed working'],
      ['Charging port', 'Assumed working'],
      ['Speakers', 'Assumed working'],
    ]);
    for (const { actualConditions } of checks) expect(actualConditions.length).toBeGreaterThan(0);
  });

  test('a laptop also has the keyboard, and a tablet does not', () => {
    expect(names(visit(4), 'visit-4')).toHaveLength(9);
    expect(names(visit(4), 'visit-4')).toContain('Keyboard');
    expect(names(visit(5), 'visit-5')).toHaveLength(8);
    expect(names(visit(5), 'visit-5')).not.toContain('Keyboard');
  });

  test.each([
    ['visit-3', visit(3), { power: 'noPower', screen: 'worseScreen', frame: 'bentFrame', back: 'crackedBack' }, [380, 100, 150, 200]],
    ['visit-3', visit(3), { battery: 'battery', port: 'port', speakers: 'speakers' }, [120, 80, 60]],
    ['visit-4', visit(4), { screen: 'crackedScreen', frame: 'scratchedFrame', back: 'crackedBack', keyboard: 'keyboard' }, [900, 120, 250, 450]],
    ['visit-4', visit(4), { power: 'noPower', battery: 'battery', port: 'port', speakers: 'speakers' }, [1400, 500, 250, 150]],
    ['visit-5', visit(5), { screen: 'crackedScreen', frame: 'bentFrame', back: 'crackedBack' }, [320, 220, 240]],
    ['visit-5', visit(5), { power: 'noPower', battery: 'battery', port: 'port', speakers: 'speakers' }, [520, 180, 90, 70]],
  ])('%s %s uses the amounts of the admin design', (owner, id, differences, amounts) => {
    const submission = read(id, owner);
    const result = evaluateAnswers(submission, answer(submission, differences));
    if (result.outcome !== 'revised') throw new Error(result.outcome);
    expect(result.deductions.map(({ amount }) => -amount)).toEqual(amounts);
    const total = amounts.reduce((sum, amount) => sum + amount, 0);
    expect(result.amount).toBe((submission.offer?.amount ?? 0) - total);
  });

  test('a better condition, or one that cannot be checked, leaves the price', async () => {
    const answers = answer(read(), { screen: 'better', battery: 'notChecked' });
    expect(await unwrap(previewPrice(nadia, answers))).toEqual({ outcome: 'unchanged' });
  });
});

describe('everything matches', () => {
  test('is refused until every check, a photo and both confirmations are there', async () => {
    const { speakers: _speakers, ...seven } = input().answers;
    const before = read();
    expect(await confirmHandover(nadia, ready)).toEqual(invalid);
    expect(await confirmHandover(nadia, ready, { ...input(), answers: seven })).toEqual(invalid);
    expect(await confirmHandover(nadia, ready, { ...input(), photos: [] })).toEqual(invalid);
    expect(await confirmHandover(nadia, { ...ready, cardsRemoved: false }, input())).toEqual(invalid);
    expect(await confirmHandover(nadia, { ...ready, accountsSignedOut: false }, input())).toEqual(invalid);
    expect(await confirmHandover(nadia, ready, input({ back: 'crackedBack' }))).toEqual(invalid);
    expect(await confirmHandover(nadia, ready, input({ back: 'notInTheList' }))).toEqual(invalid);
    expect(read()).toEqual(before);
  });

  test('saves the agent, time, answers and photos, once', async () => {
    const done = await unwrap(confirmHandover(nadia, ready, input({}, ' Small dent ')));
    expect(done).toMatchObject({ step: 'collected', agreedPrice: 1250, next: { area: 'Wapda Town' } });
    jest.setSystemTime(new Date('2027-01-04T06:00:00Z'));
    await unwrap(confirmHandover(nadia, ready, input()));
    const records = findRecords(nadia);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      agentId: 'mock-agent',
      endedAt: '2027-01-04T05:00:00.000Z',
      outcome: 'collected',
      price: 1250,
      inspection: { notes: 'Small dent' },
    });
    expect(records[0].inspection?.items).toHaveLength(8);
    expect(records[0].inspection?.photos).toHaveLength(1);
    expect(read().statusHistory.filter(({ status }) => status === 'deviceVerified')).toHaveLength(1);
    expect(read()).toMatchObject({ status: 'deviceVerified' });
    expect(read().payment).toBeUndefined();
  });

  test('updates the count, the route and the profile', async () => {
    await unwrap(confirmHandover(nadia, ready, input()));
    expect(await unwrap(getToday())).toMatchObject({ collectedCount: 3, totalCount: 6 });
    expect((await unwrap(getRoute())).stops[2].status).toBe('collected');
    expect(await unwrap(getAgentProfile())).toMatchObject({
      collectedValue: 6900,
      collectedCount: 3,
      leftCount: 3,
    });
  });
});

describe('a revised offer', () => {
  test('the API makes the price, and ignores one that is sent', async () => {
    const preview = await unwrap(previewPrice(nadia, input({ back: 'crackedBack' }).answers));
    expect(preview).toMatchObject({ agreedOffer: 1250, change: -200, amount: 1050 });
    expect(JSON.stringify(read().revisedOffer)).toBeUndefined();
    const request = {
      ...input({ back: 'crackedBack' }),
      requestId: 'one',
      reason: 'Cracked.',
      amount: 1,
      price: 1,
    };
    await unwrap(sendRevisedOffer(nadia, request));
    expect(read().revisedOffer).toMatchObject({ amount: 1050, decision: 'pending' });
  });

  test('needs a reason, a photo and a difference', async () => {
    const request = { ...input({ back: 'crackedBack' }), requestId: 'one', reason: 'Cracked.' };
    expect(await sendRevisedOffer(nadia, { ...request, reason: '  ' })).toEqual(invalid);
    expect(await sendRevisedOffer(nadia, { ...request, photos: [] })).toEqual(invalid);
    expect(await sendRevisedOffer(nadia, { ...request, answers: input().answers })).toEqual(invalid);
    expect(read().revisedOffer).toBeUndefined();
  });

  test('a lost reply can be sent again, and a second offer is refused', async () => {
    await unwrap(sendRevised());
    const first = read().revisedOffer;
    await unwrap(sendRevised());
    expect(await sendRevised({ frame: 'bentFrame' }, 'two')).toEqual(notAllowed);
    expect(read().revisedOffer).toEqual(first);
  });

  test('no handover before approval, then only at the approved price', async () => {
    await unwrap(sendRevised({ back: 'crackedBack', frame: 'bentFrame' }));
    expect(await confirmHandover(nadia, ready)).toEqual(notAllowed);
    expect(await confirmHandover(nadia, ready, input())).toEqual(notAllowed);
    expect(await closePickup(nadia)).toEqual(notAllowed);
    await answerAs('approved');
    expect(await unwrap(getVisit(nadia))).toMatchObject({ step: 'approved', agreedPrice: 900 });
    expect(await sendRevised({ back: 'crackedBack' }, 'two')).toEqual(notAllowed);
    await unwrap(confirmHandover(nadia, ready));
    const [record] = findRecords(nadia);
    expect(record).toMatchObject({ outcome: 'collected', price: 900 });
    expect(record.inspection?.items.filter(({ actual }) => actual)).toHaveLength(2);
    expect((await unwrap(getAgentProfile())).collectedValue).toBe(5650 + 900);
  });

  test('declined: it keeps its place until the pickup is closed', async () => {
    await unwrap(sendRevised());
    await answerAs('declined');
    expect(await confirmHandover(nadia, ready)).toEqual(notAllowed);
    let day = await unwrap(getToday());
    expect(day.stops[2]).toMatchObject({ id: nadia, number: 3, status: 'returnDevice', isNext: true });
    expect(day.totalCount).toBe(6);
    expect((await unwrap(closePickup(nadia))).step).toBe('returned');
    await unwrap(closePickup(nadia));
    expect(findRecords(nadia)).toMatchObject([{ outcome: 'returned' }]);
    day = await unwrap(getToday());
    expect(day.stops[5]).toMatchObject({ id: nadia, number: null, status: 'declined', phone: null });
    expect(day.totalCount).toBe(5);
    expect(read().status).toBe('declined');
  });

  test('the customer app never receives the notes', async () => {
    const request = { ...input({ back: 'crackedBack' }, 'Secret note'), requestId: 'one', reason: 'Cracked.' };
    await unwrap(sendRevisedOffer(nadia, request));
    await logInAs('visit-3');
    const replies = JSON.stringify([await unwrap(getSubmissions()), await unwrap(getNotifications())]);
    expect(replies).not.toContain('Secret note');
    expect(replies).toContain('Cracked.');
  });

  test('several differences are all named and add up', async () => {
    await unwrap(sendRevised({ back: 'crackedBack', frame: 'bentFrame' }));
    await logInAs('visit-3');
    const { items } = await unwrap(getNotifications());
    expect(items[0].text).toContain('a bent frame and a cracked back');
    const { text } = await unwrap(askAssistant({ submissionId: nadia, question: 'What is the price?' }));
    expect(text).toContain('1,250 minus 350');
  });
});

describe('the customer’s reply', () => {
  test('is asked only by the check, and used once', async () => {
    await unwrap(sendRevised());
    expect((await unwrap(checkForReply(nadia))).step).toBe('waiting');
    setNextReply('approves');
    expect((await unwrap(getVisit(nadia))).step).toBe('waiting');
    expect((await unwrap(checkForReply(nadia))).step).toBe('approved');
    expect((await unwrap(checkForReply(nadia))).step).toBe('approved');
  });
});

describe('without a price', () => {
  const close = (differences: Partial<Record<CheckId, string>> = { model: 'otherModel' }, notes = 'It is an A13') =>
    closeVisitWithoutPrice(nadia, input(differences, notes));

  test('a different model needs only that answer, a note and a photo', async () => {
    const answers: CheckAnswers = { model: { result: 'differs', actualId: 'otherModel' } };
    expect(await unwrap(previewPrice(nadia, answers))).toEqual({
      outcome: 'noPrice',
      reason: 'differentModel',
    });
    expect(await close(undefined, ' ')).toEqual(invalid);
    expect(await closeVisitWithoutPrice(nadia, { answers, photos: [], notes: 'A13' })).toEqual(invalid);
    expect(await close({})).toEqual(invalid);
    expect(await sendRevised({ model: 'otherModel' })).toEqual(invalid);
    await unwrap(closeVisitWithoutPrice(nadia, { answers, photos, notes: 'A13' }));
    await unwrap(close());
    expect(findRecords(nadia)).toHaveLength(1);
    expect(findRecords(nadia)[0]).toMatchObject({
      outcome: 'differentModel',
      submission: { offer: { amount: 1250 }, pickup: { area: 'Johar Town' } },
    });
  });

  test('when nothing is left of the price, no price is made', async () => {
    const id = visit(6);
    await unwrap(startVerification(id));
    const submission = read(id, 'visit-6');
    const answers = answer(submission, {
      power: 'noPower', screen: 'crackedScreen', frame: 'bentFrame', back: 'crackedBack',
      battery: 'battery', port: 'port', speakers: 'speakers',
    });
    expect(await unwrap(previewPrice(id, answers))).toEqual({
      outcome: 'noPrice',
      reason: 'noValidPrice',
    });
    saveSubmission({ ...submission, offer: undefined });
    expect(await unwrap(previewPrice(id, answer(submission, { back: 'crackedBack' })))).toMatchObject({
      reason: 'noValidPrice',
    });
  });

  test('the offer and pickup are cancelled, and the agent’s day is updated', async () => {
    expect((await unwrap(close())).step).toBe('leftWithCustomer');
    const after = read();
    expect(after).toMatchObject({ status: 'underReview', reviewReason: 'differentModel' });
    expect(after.offer).toBeUndefined();
    expect(after.pickup).toBeUndefined();
    const day = await unwrap(getToday());
    expect(day).toMatchObject({ collectedCount: 2, totalCount: 5 });
    expect(day.stops[5]).toMatchObject({ id: nadia, status: 'noPrice', number: null, address: null });
    expect(day.stops.find(({ isNext }) => isNext)?.area).toBe('Wapda Town');
    expect(await unwrap(getAgentProfile())).toMatchObject({ collectedValue: 5650, leftCount: 3 });
  });

  test('a later offer is accepted and a new pickup is booked', async () => {
    await unwrap(close());
    await logInAs('visit-3');
    expect(getSubmissionProgress((await unwrap(getSubmissions()))[0]).title).toBe('Under review');
    expect((await unwrap(getNotifications())).items[0].title).toBe('Offer and pickup cancelled');
    jest.setSystemTime(new Date('2027-01-04T06:00:00Z'));
    setNextReview('sendsOffer');
    const [sent] = await unwrap(getSubmissions());
    expect(getSubmissionProgress(sent).title).toBe('Offer ready');
    expect(sent.review?.model.name).not.toBe('Galaxy A12');
    const { submission } = await unwrap(getOffer(nadia));
    await unwrap(acceptOffer(nadia, submission.offer?.id ?? ''));
    const { days, contact } = await unwrap(getPickupDetails(nadia));
    const [{ date, windows }] = days;
    const booked = await unwrap(
      confirmPickup(nadia, { ...contact, area: contact.area ?? 'DHA', date, timeWindow: windows[0] }),
    );
    expect(booked.status).toBe('pickupScheduled');
    expect(booked.pickup?.verificationStartedAt).toBeUndefined();
    expect(getTimeline(booked, null).map(({ title, state }) => [title, state])).toEqual([
      ['Submitted', 'done'],
      ['Under review', 'done'],
      ['Offer accepted', 'done'],
      ['Pickup scheduled', 'current'],
      ['Device verified', 'upcoming'],
      ['Paid', 'upcoming'],
    ]);
  });
});

const setTime = (time: string) => jest.setSystemTime(new Date(time));
/** Books the first free time and gives it to the agent for that day, as the admin will. */
async function bookAgain(id = nadia, owner = 'visit-3') {
  await logInAs(owner);
  const { days, contact } = await unwrap(getPickupDetails(id));
  const [{ date, windows }] = days;
  const area = contact.area ?? 'DHA';
  const booked = await unwrap(
    confirmPickup(id, { ...contact, area, date, timeWindow: windows[0] }),
  );
  const assigned = { agentId: 'mock-agent', agentName: 'Bilal Ahmed' };
  if (booked.pickup) saveSubmission({ ...booked, pickup: { ...booked.pickup, ...assigned } });
  setTime(`${date}T13:00:00Z`);
  await logInAs('agent');
  return booked;
}

describe('no reply to a revised offer', () => {
  async function leave() {
    await unwrap(sendRevised());
    setTime('2027-01-04T05:15:00Z');
    return unwrap(leaveWithoutReply(nadia));
  }

  test('the agent can leave only after 15 minutes', async () => {
    expect(await leaveWithoutReply(nadia)).toEqual(notAllowed);
    await unwrap(sendRevised());
    setTime('2027-01-04T05:14:59Z');
    expect((await unwrap(checkForReply(nadia))).canLeave).toBe(false);
    expect(await leaveWithoutReply(nadia)).toEqual(notAllowed);
    setTime('2027-01-04T05:15:00Z');
    expect((await unwrap(checkForReply(nadia))).canLeave).toBe(true);
  });

  test('the test option skips the wait for this offer', async () => {
    await unwrap(sendRevised());
    setNextWait('skip');
    expect((await unwrap(checkForReply(nadia))).canLeave).toBe(true);
    expect((await unwrap(checkForReply(nadia))).canLeave).toBe(true);
    expect((await unwrap(leaveWithoutReply(nadia))).step).toBe('leftWithoutReply');
  });

  test('the visit closes once, and the device cannot be taken', async () => {
    expect((await leave()).step).toBe('leftWithoutReply');
    await unwrap(leaveWithoutReply(nadia));
    expect(findRecords(nadia)).toMatchObject([{ outcome: 'noReply', agentId: 'mock-agent' }]);
    const day = await unwrap(getToday());
    expect(day.totalCount).toBe(5);
    expect(day.stops[5]).toMatchObject({ id: nadia, number: null, status: 'noReply', phone: null });
    await answerAs('approved');
    expect(read()).toMatchObject({ status: 'offerAccepted', revisedOffer: { decision: 'approved' } });
    expect(await confirmHandover(nadia, ready)).toEqual(notAllowed);
    expect(await confirmHandover(nadia, ready, input())).toEqual(notAllowed);
    expect(await startVerification(nadia)).toEqual(notAllowed);
    expect((await unwrap(getToday())).stops[5].status).toBe('noReply');
  });

  test('an answer that came first counts', async () => {
    await unwrap(sendRevised());
    setTime('2027-01-04T05:20:00Z');
    await answerAs('approved');
    expect(await leaveWithoutReply(nadia)).toEqual(notAllowed);
    expect((await unwrap(getVisit(nadia))).step).toBe('approved');
  });

  test('the customer is told, and answers before booking', async () => {
    await leave();
    await logInAs('visit-3');
    const [item] = (await unwrap(getNotifications())).items;
    expect(item).toMatchObject({
      title: 'Your answer is still needed',
      text: 'The agent left your phone with you. Approve or decline PKR 1,050 by 6 Jan 2027, 10:15 am.',
      read: false,
    });
    const [listed] = await unwrap(getSubmissions());
    expect(getSubmissionProgress(listed).detail).toBe('Waiting for your decision');
    const { days, contact } = await unwrap(getPickupDetails(nadia));
    expect(contact).toMatchObject({ address: 'House 42, Block G', area: 'Johar Town' });
    const request = { ...contact, area: 'Johar Town' as const, date: days[1].date, timeWindow: '2–4 pm' as const };
    expect(await confirmPickup(nadia, request)).toEqual(notAllowed);
  });

  test('approved: a new visit starts with the checks, at the revised price', async () => {
    await leave();
    await answerAs('approved');
    const booked = await bookAgain();
    expect(booked.closedVisit).toBeUndefined();
    expect(getSubmissionProgress({ ...booked, offerExpired: false }).title).toBe('Pickup scheduled');
    expect(getTimeline(booked, null).map(({ title, state }) => [title, state])).toEqual([
      ['Submitted', 'done'],
      ['Offer accepted', 'done'],
      ['Pickup scheduled', 'current'],
      ['Device verified', 'upcoming'],
      ['Paid', 'upcoming'],
    ]);
    expect((await unwrap(getVisit(nadia))).step).toBe('notStarted');
    expect(await confirmHandover(nadia, ready, input())).toEqual(notAllowed);
    const { condition, agreedOffer } = await unwrap(startVerification(nadia));
    expect(agreedOffer).toBe(1050);
    expect(condition).toContainEqual({ label: 'Found at the last visit', value: 'a cracked back' });
    expect(condition).not.toContainEqual({ label: 'Back cover', value: 'No damage' });
    const { checks } = await unwrap(getVisit(nadia));
    expect(checks.find(({ id }) => id === 'back')).toMatchObject({
      declared: 'A cracked back',
      actualConditions: [{ id: 'better' }],
    });
    await unwrap(confirmHandover(nadia, ready, input()));
    expect(findRecords(nadia)[1]).toMatchObject({ outcome: 'collected', price: 1050 });
  });

  test('more damage at the new visit comes off the revised price', async () => {
    await leave();
    await answerAs('approved');
    await bookAgain();
    await unwrap(startVerification(nadia));
    expect(await unwrap(previewPrice(nadia, input({ battery: 'battery' }).answers))).toMatchObject({
      agreedOffer: 1050,
      amount: 930,
    });
    const sent = await unwrap(sendRevised({ battery: 'battery' }, 'two'));
    expect(sent).toMatchObject({ step: 'waiting', revisedOffer: { agreedOffer: 1050, amount: 930 } });
    await answerAs('approved');
    expect(await unwrap(confirmHandover(nadia, ready))).toMatchObject({ agreedPrice: 930 });
  });

  test('declined: it closes without a new pickup', async () => {
    await leave();
    await answerAs('declined');
    expect(read()).toMatchObject({ status: 'declined', declined: { offer: 'revised' } });
    expect((await unwrap(getToday())).stops[5].status).toBe('noReply');
  });

  test('after 48 hours it can no longer be answered', async () => {
    await leave();
    setTime('2027-01-06T05:14:59Z');
    expect(read().status).toBe('offerAccepted');
    setTime('2027-01-06T05:15:00Z');
    await logInAs('visit-3');
    const id = read().revisedOffer?.id ?? '';
    expect(await answerRevisedOffer(nadia, id, { decision: 'approved' })).toEqual(notAllowed);
    const [listed] = await unwrap(getSubmissions());
    expect(getSubmissionProgress(listed).title).toBe('Offer expired');
    expect(getTimeline(listed, null).at(-1)?.title).toBe('Revised offer expired');
    expect((await unwrap(getNotifications())).items[0]).toMatchObject({
      title: 'Revised offer expired',
      read: false,
    });
  });
});

describe('customer not available', () => {
  const omar = visit(4);

  test('only once the time window has begun, and before verification starts', async () => {
    setTime('2027-01-04T08:59:59Z');
    expect((await unwrap(getAgentPickup(omar))).canReportNotAvailable).toBe(false);
    expect(await reportNotAvailable(omar)).toEqual(notAllowed);
    setTime('2027-01-04T09:00:00Z');
    expect((await unwrap(getAgentPickup(omar))).canReportNotAvailable).toBe(true);
    await unwrap(startVerification(omar));
    expect((await unwrap(getAgentPickup(omar))).canReportNotAvailable).toBe(false);
    expect(await reportNotAvailable(omar)).toEqual(notAllowed);
  });

  test('the visit closes once, and the offer stays for a new time', async () => {
    setTime('2027-01-04T09:00:00Z');
    expect((await unwrap(reportNotAvailable(omar))).step).toBe('notAvailable');
    await unwrap(reportNotAvailable(omar));
    expect(findRecords(omar)).toMatchObject([{ outcome: 'notAvailable' }]);
    expect((await unwrap(getToday())).stops[5]).toMatchObject({ id: omar, status: 'notAvailable' });
    expect(await unwrap(getAgentPickup(omar))).toMatchObject({
      canStart: false,
      canReportNotAvailable: false,
    });
    expect(await startVerification(omar)).toEqual(notAllowed);
    const after = read(omar, 'visit-4');
    expect(after).toMatchObject({ status: 'offerAccepted', offer: { amount: 6200 } });
    await logInAs('visit-4');
    expect((await unwrap(getNotifications())).items[0]).toMatchObject({
      title: 'Choose a new pickup time',
      read: false,
    });
    const booked = await bookAgain(omar, 'visit-4');
    expect(booked).toMatchObject({ status: 'pickupScheduled', pickup: { address: 'House 87, Block F1' } });
    expect(await unwrap(startVerification(omar))).toMatchObject({ agreedOffer: 6200 });
  });
});

test('another agent and a customer cannot use any of it', async () => {
  const before = read();
  for (const [name, error] of [
    ['agent-2', 'notFound'],
    ['visit-3', 'invalidSession'],
  ] as const) {
    const refused = { ok: false, error };
    await logInAs(name);
    expect(await getVisit(nadia)).toEqual(refused);
    expect(await previewPrice(nadia, input().answers)).toEqual(refused);
    expect(await sendRevised()).toEqual(refused);
    expect(await confirmHandover(nadia, ready, input())).toEqual(refused);
    expect(await closeVisitWithoutPrice(nadia, input({ model: 'otherModel' }, 'A13'))).toEqual(refused);
    expect(await closePickup(nadia)).toEqual(refused);
    expect(await leaveWithoutReply(nadia)).toEqual(refused);
    expect(await reportNotAvailable(nadia)).toEqual(refused);
  }
  expect(read()).toEqual(before);
});

test('Kamran’s Galaxy A12 waits for the customer', async () => {
  await logInAs('agent-2');
  expect(await unwrap(getVisit(galaxy))).toMatchObject({
    step: 'waiting',
    revisedOffer: { amount: 1050, agreedOffer: 1250 },
  });
});
