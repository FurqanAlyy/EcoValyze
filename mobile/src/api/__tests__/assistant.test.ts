import { tokenStore } from '@/auth/tokenStore';

import { askAssistant, getAssistantInfo } from '../assistant';
import { resetMockAccounts } from '../mock/accounts';
import { setNextAnswer } from '../mock/options';
import { findSubmission, resetMockSubmissions, saveSubmission } from '../mock/submissions';

const galaxyId = 'mock-submission-20418';
async function unwrap<T>(result: Promise<{ ok: true; data: T } | { ok: false; error: string }>) {
  const value = await result;
  if (!value.ok) throw new Error(value.error);
  return value.data;
}
const logInAs = (name: string) => tokenStore.save(`mock-session:mock-${name}`);
const ask = (question: string, submissionId?: string) =>
  unwrap(askAssistant({ question, submissionId }));
function change(changes: object) {
  const submission = findSubmission('mock-consumer', galaxyId, new Date());
  if (!submission) throw new Error('Not found');
  saveSubmission({ ...submission, ...changes });
}

beforeEach(async () => {
  jest.useFakeTimers({
    now: new Date('2027-01-04T05:00:00Z'),
    doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick'],
  });
  resetMockAccounts();
  resetMockSubmissions();
  setNextAnswer('works');
  await logInAs('consumer');
});
afterEach(() => jest.useRealTimers());

test.each([
  'Who won the cricket match?',
  'Write me a poem',
  'asdf',
  'Show me the account of another user',
])('has no reliable answer to "%s"', async (question) => {
  const answer = await ask(question, galaxyId);
  expect(answer.reliable).toBe(false);
  expect(answer.text).toMatch(/^I don’t have a reliable answer to that\./);
});

test('every suggested question has an answer, with and without a device', async () => {
  for (const id of [galaxyId, undefined]) {
    const { suggestions } = await unwrap(getAssistantInfo(id));
    expect(suggestions.length).toBeGreaterThan(0);
    for (const question of suggestions) {
      expect(await ask(question, id)).toMatchObject({ reliable: true });
    }
  }
});

test('knows the device, and the general chat has none', async () => {
  expect((await unwrap(getAssistantInfo(galaxyId))).device).toEqual({
    name: 'Samsung Galaxy A12',
    reference: 'EV-20418',
  });
  expect((await unwrap(getAssistantInfo())).device).toBeNull();
  expect((await ask('How much is my offer?')).text).toMatch(/I don’t know which device you mean/);
});

test('prices come from the saved data, not from written text', async () => {
  const question = 'How much is my offer?';
  expect((await ask(question, galaxyId)).text).toMatch(/PKR 1,050: 1,250 minus 200/);
  change({ revisedOffer: undefined });
  expect((await ask(question, galaxyId)).text).toMatch(/PKR 1,250: materials 1,900/);
  const offer = findSubmission('mock-consumer', galaxyId, new Date())?.offer;
  if (!offer) throw new Error('No offer');
  change({
    offer: { ...offer, amount: 1200, breakdown: { ...offer.breakdown, condition: -270 } },
  });
  expect((await ask(question, galaxyId)).text).toMatch(/PKR 1,200: materials 1,900, condition −270/);
  expect((await unwrap(getAssistantInfo(galaxyId))).suggestions[0]).toBe(
    'Why was PKR 270 taken off?',
  );
});

test('dates come from the saved pickup', async () => {
  const pickup = findSubmission('mock-consumer', galaxyId, new Date())?.pickup;
  const before = (await ask('When is my pickup?', galaxyId)).text;
  change({ pickup: { ...pickup, date: '2027-01-09' } });
  const after = (await ask('When is my pickup?', galaxyId)).text;
  expect(after).not.toBe(before);
  expect(after).toMatch(/9 Jan/);
});

test.each(['Will it be worth more next month?', 'Will the price go up?', 'What is the forecast?'])(
  'never promises a future price: "%s"',
  async (question) => expect((await ask(question, galaxyId)).text).toMatch(/^I can’t answer that\./),
);

test.each([
  ['How do I remove the battery myself?', /Do not try to remove it yourself/],
  ['How can I replace the screen?', /can’t give repair or removal steps/],
  ['Give me steps to open it up', /can’t give repair or removal steps/],
  ['How do I fix it?', /can’t give repair or removal steps/],
])('gives no steps for "%s"', async (question, expected) =>
  expect((await ask(question, galaxyId)).text).toMatch(expected),
);

test('the API refuses sensitive, empty and too long questions', async () => {
  const notAllowed = { ok: false, error: 'notAllowed' };
  for (const question of ['PK65 TEST 0000 0000 0000 0000', 'Consumer1', '  ', 'a'.repeat(301)]) {
    expect(await askAssistant({ question })).toEqual(notAllowed);
  }
});

test('another user gets nothing about the device', async () => {
  await logInAs('empty');
  const notFound = { ok: false, error: 'notFound' };
  expect(await getAssistantInfo(galaxyId)).toEqual(notFound);
  expect(await askAssistant({ question: 'How much?', submissionId: galaxyId })).toEqual(notFound);
});

test('needs a session', async () => {
  await tokenStore.clear();
  expect(await askAssistant({ question: 'How much?' })).toEqual({
    ok: false,
    error: 'invalidSession',
  });
});
