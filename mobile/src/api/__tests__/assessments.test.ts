import { tokenStore } from '@/auth/tokenStore';
import type { NewSubmission, Offer, Submission } from '@/types/submission';

import {
  chooseModel,
  getAssessmentProgress,
  getModels,
  requestManualReview,
  startAssessment,
} from '../assessments';
import { resetMockAssessments } from '../mock/assessments';
import { setNextAssessment, setNextUpload, type NextAssessment } from '../mock/options';
import { findSubmission, resetMockSubmissions, saveSubmission } from '../mock/submissions';
import { createSubmission, getSubmissions, replacePhotos } from '../submissions';

const notAllowed = { ok: false, error: 'notAllowed' };
const photo = (name: string) => ({ uri: `file:///${name}.jpg` });
const draft: NewSubmission = {
  draftId: 'draft-1',
  device: { category: 'smartphone', storage: 'notSure', powersOn: 'yes' },
  photos: [
    { type: 'front', image: photo('front') },
    { type: 'back', image: photo('back') },
    { type: 'sides', image: photo('sides') },
  ],
  noVisibleDamage: true,
};
const offer: Offer = {
  id: 'test-offer',
  amount: 1000,
  breakdown: {
    recoverableMaterials: 1000,
    condition: 0,
    collectionAndProcessing: 0,
    platformMargin: 0,
  },
  ratesUpdatedAt: new Date().toISOString(),
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
};

/** Only the clock is fake, so the mock server's short waits still finish. */
const pass = (seconds: number) => jest.setSystemTime(Date.now() + seconds * 1000);

async function unwrap<T>(result: Promise<{ ok: true; data: T } | { ok: false; error: string }>) {
  const value = await result;
  if (!value.ok) throw new Error(value.error);
  return value.data;
}
async function create(changes: Partial<NewSubmission> = {}): Promise<string> {
  return (await unwrap(createSubmission({ ...draft, ...changes }))).id;
}
async function createFinished(outcome: NextAssessment = 'identified'): Promise<string> {
  const id = await create();
  setNextAssessment(outcome);
  await unwrap(startAssessment(id));
  pass(8);
  await unwrap(getAssessmentProgress(id));
  return id;
}
const progress = (id: string) => unwrap(getAssessmentProgress(id));
const read = (id: string) => findSubmission('mock-empty', id, new Date()) as Submission;
const retake = (submissionId: string, draftId = 'retake-1') =>
  replacePhotos({
    submissionId,
    draftId,
    photos: [{ type: 'front', image: photo('new-front') }],
    noVisibleDamage: true,
  });

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick'] });
  resetMockSubmissions();
  resetMockAssessments();
  setNextAssessment('identified');
  setNextUpload('works');
  await tokenStore.save('mock-session:mock-empty');
});
afterEach(() => jest.useRealTimers());

describe('progress and outcomes', () => {
  test('reports each step and then the result', async () => {
    const id = await create();
    const started = await unwrap(startAssessment(id));
    expect(started.assessment).toMatchObject({ status: 'running', step: 'identifyingModel' });
    pass(4);
    expect((await progress(id)).assessment).toMatchObject({ step: 'checkingDamage' });
    pass(4);
    const { assessment, status } = await progress(id);
    expect(status).toBe('submitted');
    expect(assessment).toMatchObject({
      status: 'identified',
      suggestion: { model: { brand: 'Samsung', name: 'Galaxy A12' }, confidence: 91 },
    });
    expect(assessment?.step).toBeUndefined();
  });

  test.each([
    ['noDamage', 'identified', 0],
    ['notIdentified', 'notIdentified', 2],
    ['fails', 'failed', 0],
  ] as const)('%s', async (option, status, damageCount) => {
    const { assessment } = read(await createFinished(option));
    expect(assessment?.status).toBe(status);
    expect(assessment?.visibleDamage).toHaveLength(damageCount);
    expect(assessment?.suggestion !== undefined).toBe(status === 'identified');
  });

  test('starting twice keeps the same check, and a failed one is replaced', async () => {
    const id = await create();
    const first = (await unwrap(startAssessment(id))).assessment?.id;
    expect((await unwrap(startAssessment(id))).assessment?.id).toBe(first);
    expect(await unwrap(getSubmissions())).toHaveLength(1);

    const failed = await create({ draftId: 'draft-2' });
    setNextAssessment('fails');
    const failedId = (await unwrap(startAssessment(failed))).assessment?.id;
    pass(8);
    await progress(failed);
    const { assessment } = await unwrap(startAssessment(failed));
    expect(assessment?.status).toBe('running');
    expect(assessment?.id).not.toBe(failedId);
    expect(await unwrap(getSubmissions())).toHaveLength(2);
  });

  test('the customer’s own damage answer is kept when the AI finds damage', async () => {
    const submission = read(await createFinished());
    expect(submission.noVisibleDamage).toBe(true);
    expect(submission.assessment?.visibleDamage).toHaveLength(2);
  });
});

describe('late results', () => {
  test('a result for replaced photos is ignored', async () => {
    const id = await create();
    await unwrap(startAssessment(id));
    pass(6);
    await unwrap(retake(id));
    pass(2);
    expect((await progress(id)).assessment).toBeUndefined();

    // The old check would finish now, while the new one has only started.
    setNextAssessment('notIdentified');
    const second = await create({ draftId: 'draft-2' });
    await unwrap(startAssessment(second));
    pass(6);
    await unwrap(retake(second, 'retake-2'));
    const current = (await unwrap(startAssessment(second))).assessment?.id;
    pass(3);
    expect((await progress(second)).assessment).toMatchObject({ id: current, status: 'running' });
    pass(5);
    expect((await progress(second)).assessment).toMatchObject({ id: current, status: 'identified' });
  });

  test('a result is ignored when the submission is Under review', async () => {
    const id = await create();
    await unwrap(startAssessment(id));
    pass(3);
    await unwrap(requestManualReview(id));
    const before = read(id);
    pass(20);
    expect(await progress(id)).toEqual(before);
    expect(before.status).toBe('underReview');
    expect(before.assessment).toMatchObject({ status: 'cancelled' });
    expect(before.assessment?.suggestion).toBeUndefined();
  });
});

describe('changing the model', () => {
  test('keeps the photos, the damage and the AI’s suggestion', async () => {
    const id = await createFinished();
    const before = read(id);
    const after = await unwrap(chooseModel(id, 'galaxy-a13'));
    expect(after.photos).toEqual(before.photos);
    expect(after.assessment).toEqual({
      ...before.assessment,
      chosenModel: { id: 'galaxy-a13', category: 'smartphone', brand: 'Samsung', name: 'Galaxy A13' },
    });
  });

  test('cancels an offer, but choosing the same model does not', async () => {
    const id = await createFinished();
    saveSubmission({ ...read(id), offer });
    expect((await unwrap(chooseModel(id, 'galaxy-a12'))).offer).toEqual(offer);
    expect(await chooseModel(id, 'galaxy-a13')).toEqual({
      ok: false,
      error: 'hasOffer',
      amount: 1000,
    });
    expect(read(id).offer).toEqual(offer);
    const changed = await unwrap(chooseModel(id, 'galaxy-a13', { cancelOffer: true }));
    expect(changed.offer).toBeUndefined();
  });

  test('refuses a model of another type, and a check without an answer', async () => {
    const id = await createFinished();
    expect(await chooseModel(id, 'pavilion-15')).toEqual(notAllowed);
    const running = await create({ draftId: 'draft-2' });
    await unwrap(startAssessment(running));
    expect(await chooseModel(running, 'galaxy-a13')).toEqual(notAllowed);
  });

  test('the list has only models of the chosen type', async () => {
    for (const category of ['smartphone', 'laptop', 'tablet'] as const) {
      const models = await unwrap(getModels(category));
      expect(models.length).toBeGreaterThan(0);
      expect(models.every((model) => model.category === category)).toBe(true);
      expect(new Set(models.map(({ id }) => id)).size).toBe(models.length);
    }
  });
});

describe('manual review', () => {
  test('asking twice changes the status once', async () => {
    const id = await createFinished('notIdentified');
    const first = await unwrap(requestManualReview(id));
    expect(first.statusHistory.map(({ status }) => status)).toEqual(['submitted', 'underReview']);
    pass(60);
    expect(await unwrap(requestManualReview(id))).toEqual(first);
  });
});

describe('retaking photos', () => {
  test('keeps the submission and its reference, and clears the assessment and offer', async () => {
    const id = await createFinished();
    const before = read(id);
    saveSubmission({ ...before, offer });
    expect(await unwrap(retake(id))).toEqual({ id });
    const after = read(id);
    expect(after.reference).toBe(before.reference);
    expect(after.photos).toEqual([{ type: 'front', image: photo('new-front') }]);
    expect(after.assessment).toBeUndefined();
    expect(after.offer).toBeUndefined();
    expect(await unwrap(getSubmissions())).toHaveLength(1);
  });

  test('sending the same photos again does not clear the new check', async () => {
    const id = await createFinished();
    setNextUpload('replyLost');
    expect(await retake(id)).toEqual({ ok: false, error: 'network' });
    const { assessment } = await unwrap(startAssessment(id));
    expect(await unwrap(retake(id))).toEqual({ id });
    expect(read(id).assessment).toEqual(assessment);
  });
});

describe('when changes are refused', () => {
  test.each(['underReview', 'offerAccepted', 'pickupScheduled', 'paid', 'declined'] as const)(
    '%s',
    async (status) => {
      const id = await createFinished();
      const submission = saveSubmission({ ...read(id), status });
      expect(await chooseModel(id, 'galaxy-a13')).toEqual(notAllowed);
      expect(await retake(id)).toEqual(notAllowed);
      expect(await startAssessment(id)).toEqual(notAllowed);
      if (status !== 'underReview') expect(await requestManualReview(id)).toEqual(notAllowed);
      expect(read(id)).toEqual(submission);
    },
  );

  test('another user’s submission cannot be read or changed', async () => {
    const id = await createFinished();
    await tokenStore.save('mock-session:mock-past');
    const notFound = { ok: false, error: 'notFound' };
    expect(await getAssessmentProgress(id)).toEqual(notFound);
    expect(await startAssessment(id)).toEqual(notFound);
    expect(await chooseModel(id, 'galaxy-a13')).toEqual(notFound);
    expect(await requestManualReview(id)).toEqual(notFound);
    expect(await retake(id)).toEqual(notFound);
  });
});
