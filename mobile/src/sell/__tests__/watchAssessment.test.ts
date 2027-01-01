import { AppState, type AppStateStatus } from 'react-native';

import * as api from '@/api/assessments';
import type { Assessment, Submission } from '@/types/submission';

import { watchAssessment } from '../watchAssessment';

jest.mock('@/api/assessments', () => ({
  getAssessmentProgress: jest.fn(),
  startAssessment: jest.fn(),
}));
const getProgress = jest.mocked(api.getAssessmentProgress);
const start = jest.mocked(api.startAssessment);

const networkError = { ok: false, error: 'network' } as const;
function reply(status?: Assessment['status'], changes: Partial<Submission> = {}) {
  const assessment = status && { id: 'check', status, visibleDamage: [], undamagedParts: [] };
  const data = { id: 'one', status: 'submitted', assessment, ...changes } as Submission;
  return { ok: true, data } as const;
}

let changeAppState: (state: AppStateStatus) => void;
const onEnd = jest.fn();
const onUpdate = jest.fn();
const pass = (seconds: number) => jest.advanceTimersByTimeAsync(seconds * 1000);
const watch = (restartFailed = false) =>
  watchAssessment({ submissionId: 'one', restartFailed, onUpdate, onEnd });

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  getProgress.mockReset().mockResolvedValue(reply('running'));
  start.mockReset().mockResolvedValue(reply('running'));
  AppState.currentState = 'active';
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    changeAppState = listener as typeof changeAppState;
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => jest.useRealTimers());

test('asks regularly until there is an answer, then stops', async () => {
  watch();
  await pass(4);
  expect(getProgress).toHaveBeenCalledTimes(3);
  expect(onEnd).not.toHaveBeenCalled();
  getProgress.mockResolvedValue(reply('identified'));
  await pass(2);
  expect(onEnd.mock.calls).toEqual([['finished']]);
  await pass(60);
  expect(getProgress).toHaveBeenCalledTimes(4);
  expect(start).not.toHaveBeenCalled();
});

test('times out after 30 seconds, not before', async () => {
  watch();
  await pass(29.9);
  expect(onEnd).not.toHaveBeenCalled();
  await pass(0.2);
  expect(onEnd.mock.calls).toEqual([['timedOut']]);
});

describe('connection', () => {
  test('two failures are not shown, and a good reply resets the count', async () => {
    getProgress
      .mockResolvedValueOnce(networkError)
      .mockResolvedValueOnce(networkError)
      .mockResolvedValueOnce(reply('running'))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(networkError);
    watch();
    await pass(12);
    expect(onEnd).not.toHaveBeenCalled();
  });

  test('three failures in a row are shown', async () => {
    getProgress.mockResolvedValue(networkError);
    watch();
    await pass(3.9);
    expect(onEnd).not.toHaveBeenCalled();
    await pass(0.2);
    expect(getProgress).toHaveBeenCalledTimes(3);
    expect(onEnd.mock.calls).toEqual([['noConnection']]);
  });

  test('a failed start is shown at once', async () => {
    getProgress.mockResolvedValue(reply());
    start.mockResolvedValue(networkError);
    watch();
    await pass(0);
    expect(start).toHaveBeenCalledTimes(1);
    expect(onEnd.mock.calls).toEqual([['noConnection']]);
  });

  test('requests that never answer also end', async () => {
    getProgress.mockReturnValue(new Promise(() => {}));
    watch();
    await pass(34);
    expect(onEnd.mock.calls).toEqual([['noConnection']]);
  });

  test('when the time runs out, the last reply decides what is shown', async () => {
    watch();
    await pass(27);
    getProgress.mockResolvedValue(networkError);
    await pass(3.1);
    expect(onEnd.mock.calls).toEqual([['noConnection']]);
  });
});

describe('background', () => {
  test('nothing is asked, and the time does not count', async () => {
    watch();
    await pass(20);
    const count = getProgress.mock.calls.length;
    changeAppState('background');
    await pass(600);
    expect(getProgress).toHaveBeenCalledTimes(count);
    expect(onEnd).not.toHaveBeenCalled();
    changeAppState('active');
    await pass(9);
    expect(onEnd).not.toHaveBeenCalled();
    await pass(1.1);
    expect(onEnd.mock.calls).toEqual([['timedOut']]);
  });

  test('on return it asks first, so a finished check is not shown as a timeout', async () => {
    watch();
    await pass(29.9);
    changeAppState('background');
    await pass(600);
    getProgress.mockResolvedValue(reply('identified'));
    changeAppState('active');
    await pass(0);
    expect(onEnd.mock.calls).toEqual([['finished']]);
  });

  test('a reply from before the background is ignored', async () => {
    let answer: (result: api.AssessmentResult) => void = () => {};
    getProgress.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    watch();
    changeAppState('background');
    answer(networkError);
    await pass(5);
    expect(onUpdate).not.toHaveBeenCalled();
    changeAppState('active');
    await pass(0);
    expect(getProgress).toHaveBeenCalledTimes(2);
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  test('a short loss of focus, such as the notification shade, changes nothing', async () => {
    watch();
    await pass(1);
    changeAppState('inactive');
    changeAppState('active');
    await pass(0);
    expect(getProgress).toHaveBeenCalledTimes(1);
  });
});

test('a failed check is only shown, and is started again by Try again', async () => {
  getProgress.mockResolvedValue(reply('failed'));
  watch();
  await pass(0);
  expect(onEnd.mock.calls).toEqual([['failed']]);
  expect(start).not.toHaveBeenCalled();
  watch(true);
  await pass(0);
  expect(start).toHaveBeenCalledTimes(1);
});

test('ends when the submission has moved on, is missing, or the session ended', async () => {
  getProgress
    .mockResolvedValueOnce(reply('cancelled', { status: 'underReview' }))
    .mockResolvedValueOnce({ ok: false, error: 'notFound' })
    .mockResolvedValueOnce({ ok: false, error: 'invalidSession' });
  for (let count = 0; count < 3; count += 1) {
    watch();
    await pass(0);
  }
  expect(onEnd.mock.calls).toEqual([['left'], ['left'], ['invalidSession']]);
});

test('stopping drops the reply', async () => {
  const stop = watch();
  stop();
  await pass(10);
  expect(onUpdate).not.toHaveBeenCalled();
  expect(getProgress).toHaveBeenCalledTimes(1);
});
