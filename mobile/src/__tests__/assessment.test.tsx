import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';

import * as assessmentsApi from '@/api/assessments';
import { resetMockAccounts } from '@/api/mock/accounts';
import { resetMockAssessments } from '@/api/mock/assessments';
import { setNextAssessment, setNextUpload, type NextAssessment } from '@/api/mock/options';
import { addSubmission, findSubmissionsOf, resetMockSubmissions } from '@/api/mock/submissions';
import * as submissionsApi from '@/api/submissions';
import { tokenStore } from '@/auth/tokenStore';
import * as photos from '@/sell/photos';
import type { DeviceCategory, PhotoType } from '@/types/submission';

jest.mock('@/sell/photos', () => ({ takePhoto: jest.fn(), choosePhoto: jest.fn() }));

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const findHeading = (name: string) => screen.findByRole('header', { name });
const goBack = () => act(() => router.back());
const pass = (seconds: number) => act(() => jest.advanceTimersByTimeAsync(seconds * 1000));
const getCreated = () => findSubmissionsOf('mock-empty', new Date());
const search = (text: string) => fireEvent.changeText(screen.getByLabelText('Search models'), text);

const allPhotos: PhotoType[] = ['front', 'back', 'sides', 'damage'];

/** Puts one submission on the mock server, as if its photos were just uploaded. */
function addDevice(types = allPhotos, category: DeviceCategory = 'smartphone'): string {
  return addSubmission(
    'mock-empty',
    {
      draftId: 'draft',
      device: { category, storage: 'notSure', powersOn: 'yes' },
      photos: types.map((type) => ({ type, image: { uri: `file:///old-${type}.jpg` } })),
      noVisibleDamage: !types.includes('damage'),
    },
    new Date(),
  ).id;
}
async function openHome() {
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByText('Active submission');
}
/** Opens the device from Home, which starts its check. */
async function openChecking(outcome: NextAssessment = 'identified') {
  setNextAssessment(outcome);
  await openHome();
  await press(/Next: we review your device/);
  await findHeading('Checking your photos');
  await pass(0.1);
}
async function openResult(outcome: NextAssessment = 'identified') {
  await openChecking(outcome);
  await pass(10);
  await press('See result');
  await screen.findByRole('button', { name: /^(See offer|Choose from model list)$/ });
}

beforeEach(async () => {
  resetMockAccounts();
  resetMockSubmissions();
  resetMockAssessments();
  setNextUpload('works');
  setNextAssessment('identified');
  await tokenStore.save('mock-session:mock-empty');
  jest
    .mocked(photos.takePhoto)
    .mockReset()
    .mockResolvedValue({ status: 'ready', uri: 'file:///new.jpg' });
});
afterEach(() => jest.restoreAllMocks());

describe('Checking', () => {
  async function expectConnectionError() {
    expect(await findHeading('We could not connect')).toBeOnTheScreen();
    expect(
      screen.getByText('Your photos are kept. Check your internet and try again.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('This is taking too long')).toBeNull();
  }

  test('shows only the progress that the API reports', async () => {
    addDevice();
    await openChecking();
    expect(screen.getByText('This usually takes about 15 seconds.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Photos uploaded, Done')).toBeOnTheScreen();
    expect(screen.getByLabelText('Identifying the model, In progress')).toBeOnTheScreen();
    expect(screen.getByLabelText('Checking visible damage, Not started')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'See result' })).toBeNull();
    await pass(5);
    expect(screen.getByLabelText('Identifying the model, Done')).toBeOnTheScreen();
    expect(screen.getByLabelText('Checking visible damage, In progress')).toBeOnTheScreen();
    await pass(5);
    await press('See result');
    expect(await findHeading('Samsung Galaxy A12')).toBeOnTheScreen();
    await goBack();
    expect(screen).toHavePathname('/home');
  });

  test('a timeout continues the same check', async () => {
    addDevice();
    await openChecking('slow');
    const before = getCreated()[0].assessment?.id;
    await pass(31);
    expect(await findHeading('This is taking too long')).toBeOnTheScreen();
    expect(screen.queryByText('We could not connect')).toBeNull();
    await press('Try again');
    expect(await findHeading('Checking your photos')).toBeOnTheScreen();
    await pass(12);
    expect(screen.getByRole('button', { name: 'See result' })).toBeOnTheScreen();
    expect(getCreated()).toHaveLength(1);
    expect(getCreated()[0].assessment?.id).toBe(before);
  });

  test('a lost connection is shown after three tries, and Try again continues', async () => {
    addDevice();
    await openChecking('noConnection');
    await pass(3);
    expect(screen.queryByText('We could not connect')).toBeNull();
    await pass(4);
    await expectConnectionError();
    await press('Try again');
    await pass(5);
    expect(screen.getByRole('button', { name: 'See result' })).toBeOnTheScreen();
    expect(getCreated()).toHaveLength(1);
  });

  test('a check that cannot start is shown at once', async () => {
    addDevice();
    jest
      .spyOn(assessmentsApi, 'startAssessment')
      .mockResolvedValueOnce({ ok: false, error: 'network' });
    await openHome();
    await press(/Next: we review your device/);
    await expectConnectionError();
    await press('Try again');
    expect(await findHeading('Checking your photos')).toBeOnTheScreen();
    await pass(10);
    expect(screen.getByRole('button', { name: 'See result' })).toBeOnTheScreen();
  });

  test('a failed check can be tried again on the same submission', async () => {
    addDevice();
    await openChecking('fails');
    await pass(10);
    expect(await findHeading('We could not check your photos')).toBeOnTheScreen();
    await press('Back');
    await screen.findByText('Next: try the check again');
    await press(/Next: try the check again/);
    expect(await findHeading('We could not check your photos')).toBeOnTheScreen();
    await press('Try again');
    await pass(10);
    expect(screen.getByRole('button', { name: 'See result' })).toBeOnTheScreen();
    expect(getCreated()).toHaveLength(1);
  });

  test.each(['Back', 'Close'])('%s goes to Home without a warning', async (name) => {
    addDevice();
    await openChecking();
    await press(name);
    expect(screen).toHavePathname('/home');
    expect(screen.queryByText('Leave without finishing?')).toBeNull();
    expect(await screen.findByText('We are checking your photos')).toBeOnTheScreen();
  });
});

describe('returning after the app was closed', () => {
  test('a running check opens Checking, and a finished one opens the result', async () => {
    addDevice();
    await openChecking();
    await screen.unmount();
    await openHome();
    await press(/We are checking your photos/);
    expect(await findHeading('Checking your photos')).toBeOnTheScreen();
    await screen.unmount();
    jest.setSystemTime(Date.now() + 60_000);
    await openHome();
    await press(/Next: see your result/);
    expect(await findHeading('Samsung Galaxy A12')).toBeOnTheScreen();
    expect(getCreated()).toHaveLength(1);
  });
});

describe('Result', () => {
  test('identified: model, confidence, damage and the note', async () => {
    addDevice();
    await openResult();
    expect(screen.getByText('91% confidence, from your 4 photos')).toBeOnTheScreen();
    for (const text of ['Cracked screen', 'Lower left corner', 'Light scratches', 'Back cover']) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    expect(screen.getByText(/^Photos cannot show internal faults/)).toBeOnTheScreen();
    await press('See offer');
    expect(await findHeading('Our offer for your Samsung Galaxy A12')).toBeOnTheScreen();
    await goBack();
    expect(await findHeading('Samsung Galaxy A12')).toBeOnTheScreen();
  });

  test('no damage', async () => {
    addDevice();
    await openResult('noDamage');
    expect(screen.getByText('No damage seen in your photos.')).toBeOnTheScreen();
    expect(screen.queryByText('Back cover')).toBeNull();
  });

  test('the AI’s damage is shown when the customer saw none', async () => {
    addDevice(['front', 'back', 'sides']);
    await openResult();
    expect(screen.getByText('91% confidence, from your 3 photos')).toBeOnTheScreen();
    expect(screen.getByText('Cracked screen')).toBeOnTheScreen();
    expect(getCreated()[0].noVisibleDamage).toBe(true);
  });

  test('a failed load offers Try again', async () => {
    addDevice();
    await openChecking();
    await pass(10);
    jest
      .spyOn(submissionsApi, 'getSubmission')
      .mockResolvedValueOnce({ ok: false, error: 'network' });
    await press('See result');
    expect(await findHeading('We could not connect')).toBeOnTheScreen();
    await press('Try again');
    expect(await findHeading('Samsung Galaxy A12')).toBeOnTheScreen();
  });
});

describe('Model list', () => {
  test('changing the model removes the confidence and keeps the rest', async () => {
    addDevice();
    await openResult();
    await press('Not correct? Change model');
    expect(await screen.findByRole('radio', { name: 'Samsung Galaxy A12' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Oppo A54' }));
    expect(await findHeading('Oppo A54')).toBeOnTheScreen();
    expect(screen.queryByText('Choose a model')).toBeNull();
    expect(screen.getByText('Model chosen by you, 4 photos kept')).toBeOnTheScreen();
    expect(screen.queryByText(/confidence/)).toBeNull();
    expect(screen.getByText('Cracked screen')).toBeOnTheScreen();
    expect(getCreated()[0].assessment?.suggestion?.model.name).toBe('Galaxy A12');
    await press('Back');
    expect(await screen.findByText('Oppo A54')).toBeOnTheScreen();
  });

  test('choosing the suggested model only closes the list', async () => {
    addDevice();
    await openResult();
    await press('Not correct? Change model');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Samsung Galaxy A12' }));
    expect(screen.queryByText('Choose a model')).toBeNull();
    expect(screen.getByText(/^91% confidence/)).toBeOnTheScreen();
    expect(getCreated()[0].assessment?.chosenModel).toBeUndefined();
  });

  test('searches brand and model, and offers a review when nothing matches', async () => {
    addDevice();
    await openResult('notIdentified');
    expect(await findHeading('We could not identify this model')).toBeOnTheScreen();
    await press('Choose from model list');
    await screen.findByRole('radio', { name: 'Vivo Y20' });
    await search(' samsung a1');
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    await search('iphone');
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(
      screen.getByText('No models match. Check the spelling or send it for manual review.'),
    ).toBeOnTheScreen();
    await press('Close model list');
    await press('Choose from model list');
    await screen.findByRole('radio', { name: 'Vivo Y20' });
    await search('iphone');
    await fireEvent.press(
      screen.getAllByRole('button', { name: 'Send for manual review' }).slice(-1)[0],
    );
    expect(await findHeading('Sent for manual review')).toBeOnTheScreen();
  });

  test('lists only the chosen device type', async () => {
    addDevice(allPhotos, 'tablet');
    await openResult('notIdentified');
    await press('Choose from model list');
    expect(await screen.findByRole('radio', { name: 'Lenovo Tab M8' })).toBeOnTheScreen();
    expect(screen.queryByText('Oppo A54')).toBeNull();
    expect(screen.queryByText('HP Pavilion 15')).toBeNull();
  });

  test('a list that does not load offers Try again, and a refused change is explained', async () => {
    addDevice();
    await openResult();
    jest
      .spyOn(assessmentsApi, 'getModels')
      .mockResolvedValueOnce({ ok: false, error: 'network' });
    await press('Not correct? Change model');
    await screen.findByText(/^We could not connect/);
    await press('Try again');
    jest
      .spyOn(assessmentsApi, 'chooseModel')
      .mockResolvedValueOnce({ ok: false, error: 'notAllowed' });
    await fireEvent.press(await screen.findByRole('radio', { name: 'Vivo Y20' }));
    expect(await screen.findByText(/can no longer be changed/)).toBeOnTheScreen();
  });
});

describe('Manual review', () => {
  test('from a timeout: one request, an active submission, and Back goes to Home', async () => {
    const request = jest.spyOn(assessmentsApi, 'requestManualReview');
    addDevice();
    await openChecking('slow');
    await pass(31);
    const button = screen.getByRole('button', { name: 'Send for manual review' });
    await act(async () => {
      button.props.onClick?.();
      button.props.onClick?.();
    });
    expect(await findHeading('Sent for manual review')).toBeOnTheScreen();
    expect(request).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();
    await goBack();
    expect(screen).toHavePathname('/home');
    expect(router.canGoBack()).toBe(false);
    const card = within(await screen.findByRole('button', { name: /Under review/ }));
    expect(card.getByText('Next: we send you an offer')).toBeOnTheScreen();
    await pass(60);
    await press(/Under review/);
    expect(await findHeading('Submission details')).toBeOnTheScreen();
    expect(getCreated()[0].status).toBe('underReview');
  });

  test('from Not identified, and Back to home', async () => {
    addDevice();
    await openResult('notIdentified');
    jest
      .spyOn(assessmentsApi, 'requestManualReview')
      .mockResolvedValueOnce({ ok: false, error: 'network' });
    await press(/^Send for manual review/);
    expect(await screen.findByText(/^We could not connect/)).toBeOnTheScreen();
    await press(/^Send for manual review/);
    await findHeading('Sent for manual review');
    await press('Back to home');
    expect(screen).toHavePathname('/home');
    expect(await screen.findByText('Under review')).toBeOnTheScreen();
  });
});

describe('Retake photos', () => {
  async function openRetake() {
    addDevice();
    await openResult('notIdentified');
    await press(/^Retake photos/);
    await findHeading('Add four photos');
  }
  async function replaceBack() {
    await press('Retake back photo');
    await press('Take photo');
    await waitFor(() =>
      expect(screen.getByTestId('back-photo').props.source).toEqual({ uri: 'file:///new.jpg' }),
    );
  }

  test('updates the same submission and starts a new check', async () => {
    await openRetake();
    const [before] = getCreated();
    expect(screen.getByRole('button', { name: 'Assess device' })).toBeDisabled();
    await replaceBack();
    await press('Assess device');
    expect(await findHeading('Checking your photos')).toBeOnTheScreen();
    await pass(0.1);
    const [after, ...others] = getCreated();
    expect(others).toHaveLength(0);
    expect(after.reference).toBe(before.reference);
    expect(after.photos[1].image).toEqual({ uri: 'file:///new.jpg' });
    expect(after.photos[0]).toEqual(before.photos[0]);
    expect(after.assessment?.status).toBe('running');
    expect(after.assessment?.id).not.toBe(before.assessment?.id);
    await goBack();
    expect(screen).toHavePathname('/home');
  });

  test('leaving asks only when a photo changed', async () => {
    await openRetake();
    await press('Back');
    expect(await findHeading('We could not identify this model')).toBeOnTheScreen();
    await press(/^Retake photos/);
    await findHeading('Add four photos');
    await replaceBack();
    await press('Close');
    await findHeading('Leave without finishing?');
    expect(
      screen.getByText('Your new photos will not be saved. Your earlier photos are kept.'),
    ).toBeOnTheScreen();
    await press('Leave');
    expect(await findHeading('We could not identify this model')).toBeOnTheScreen();
    expect(getCreated()[0].photos[1].image).toEqual({ uri: 'file:///old-back.jpg' });
  });

  test('a refused upload is explained', async () => {
    await openRetake();
    await replaceBack();
    jest
      .spyOn(submissionsApi, 'replacePhotos')
      .mockResolvedValueOnce({ ok: false, error: 'notAllowed' });
    await press('Assess device');
    expect(await screen.findByText(/can no longer be changed/)).toBeOnTheScreen();
  });
});
