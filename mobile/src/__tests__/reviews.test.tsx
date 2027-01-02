import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { resetMockAccounts } from '@/api/mock/accounts';
import { resetMockAssessments } from '@/api/mock/assessments';
import { setNextReview, setNextUpload, type NextReview } from '@/api/mock/options';
import { findSubmission, resetMockSubmissions } from '@/api/mock/submissions';
import * as submissionsApi from '@/api/submissions';
import { tokenStore } from '@/auth/tokenStore';
import * as photos from '@/sell/photos';
import { formatDay } from '@/utils/pakistanTime';

jest.mock('@/sell/photos');

const id = 'mock-submission-20401';
const blurred = 'The photos are blurred. Please take them again in good light.';
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const pressTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const findHeading = (name: string) => screen.findByRole('header', { name });
const read = () => findSubmission('mock-statuses', id, new Date());

async function openHome(next: NextReview) {
  setNextReview(next);
  await tokenStore.save('mock-session:mock-statuses');
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Value a device' });
  await waitFor(() => expect(screen.queryAllByText(/^Oppo A54$/).length).toBeGreaterThan(0));
}
async function openList() {
  await pressTab('Submissions');
  await waitFor(() => expect(screen.queryByLabelText('Loading your submissions')).toBeNull());
}
async function openDetails(next: NextReview) {
  await openHome(next);
  await openList();
  await press(/Oppo A54/);
  await findHeading('Submission details');
  await screen.findByText('Reference EV-20401');
}
async function openRetake() {
  await openDetails('asksForPhotos');
  await press('Retake photos');
  await findHeading('Add four photos');
}
/** The sample has one photo, so the other three are added. */
async function addPhotos() {
  for (const name of ['Take back photo', 'Take sides photo', 'Take damage photo']) {
    await fireEvent.press(await screen.findByRole('button', { name }));
  }
  await screen.findByRole('button', { name: 'Send photos' });
}

beforeEach(() => {
  resetMockAccounts();
  resetMockSubmissions();
  resetMockAssessments();
  setNextUpload('works');
  jest
    .mocked(photos.takePhoto)
    .mockReset()
    .mockResolvedValue({ status: 'ready', uri: 'file:///new.jpg' });
});
afterEach(() => {
  setNextReview('waits');
  jest.restoreAllMocks();
});

describe('new photos needed', () => {
  test('Home and the list show it, and Home opens the details', async () => {
    await openHome('asksForPhotos');
    expect(screen.getByText('New photos needed')).toBeOnTheScreen();
    expect(screen.getByText('Next: retake your photos')).toBeOnTheScreen();
    await openList();
    expect(screen.getByText('New photos needed')).toBeOnTheScreen();
    await pressTab('Home');
    await press(/New photos needed/);
    expect(await screen.findByText(blurred)).toBeOnTheScreen();
  });

  test('the details show the reason, and there is no such button without a request', async () => {
    await openDetails('asksForPhotos');
    expect(screen.getByRole('header', { name: 'New photos needed' })).toBeOnTheScreen();
    expect(screen.getByText(blurred)).toBeOnTheScreen();
    expect(screen.getByText('Waiting for your new photos')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Retake photos' })).toBeOnTheScreen();
  });

  test('under review without a request, the photos cannot be retaken', async () => {
    await openDetails('waits');
    expect(screen.queryByRole('button', { name: 'Retake photos' })).toBeNull();
    await act(() => router.push({ pathname: '/retake/[id]', params: { id } }));
    await waitFor(() => expect(screen).toHavePathname('/home'));
  });

  test('a double tap sends once, and the details wait for a person again', async () => {
    const replace = jest.spyOn(submissionsApi, 'replacePhotos');
    await openRetake();
    await addPhotos();
    const button = screen.getByRole('button', { name: 'Send photos' });
    await act(async () => {
      button.props.onClick?.();
      button.props.onClick?.();
    });
    expect(await screen.findByText('A person is checking your photos')).toBeOnTheScreen();
    expect(replace).toHaveBeenCalledTimes(1);
    expect(screen).toHavePathname(`/submissions/${id}`);
    expect(screen.getByText('Reference EV-20401')).toBeOnTheScreen();
    expect(screen.queryByText(blurred)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retake photos' })).toBeNull();
    expect(read()?.status).toBe('underReview');
    expect(read()?.photos).toHaveLength(4);
    await press('Back');
    expect(await screen.findByLabelText('Search by model')).toBeOnTheScreen();
  });

  test('a failed upload keeps the photos and can be tried again', async () => {
    await openRetake();
    await addPhotos();
    setNextUpload('fails');
    await press('Send photos');
    await screen.findByText(/^We could not upload your photos/);
    await press('Try again');
    expect(await screen.findByText('A person is checking your photos')).toBeOnTheScreen();
  });

  test('the notification opens the details', async () => {
    await openHome('asksForPhotos');
    await press(/^Notifications, 1 unread/);
    await fireEvent.press(
      await screen.findByRole('button', { name: /^Unread\. New photos needed/ }),
    );
    expect(await screen.findByText(blurred)).toBeOnTheScreen();
  });
});

describe('no offer', () => {
  test('the details show our reason and that the device stays with the customer', async () => {
    await openDetails('noOffer');
    expect(screen.getByRole('header', { name: 'No offer' })).toBeOnTheScreen();
    expect(screen.getByText('Declined')).toBeOnTheScreen();
    expect(screen.getByText('Our reason')).toBeOnTheScreen();
    expect(screen.getByText('We do not buy this model yet.')).toBeOnTheScreen();
    expect(screen.getByText('You keep your phone. There is no charge.')).toBeOnTheScreen();
    expect(screen.getByText('No offer made')).toBeOnTheScreen();
    expect(screen.queryByText('Your reason')).toBeNull();
    expect(screen.queryByText('Offer declined')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retake photos' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Value again' })).toBeOnTheScreen();
  });

  test('Home lists it as a device without an offer', async () => {
    await openHome('noOffer');
    const day = formatDay(new Date().toISOString());
    expect(screen.getByText(`No offer made, ${day}`)).toBeOnTheScreen();
    expect(screen.queryByText(`Offer declined on ${day}`)).toBeNull();
  });
});
