import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import { resetMockAccounts } from '@/api/mock/accounts';
import { resetMockAssessments } from '@/api/mock/assessments';
import { setNextUpload } from '@/api/mock/options';
import { findSubmissionsOf, resetMockSubmissions } from '@/api/mock/submissions';
import * as submissionsApi from '@/api/submissions';
import { tokenStore } from '@/auth/tokenStore';
import * as photos from '@/sell/photos';

jest.mock('@/sell/photos', () => ({ takePhoto: jest.fn(), choosePhoto: jest.fn() }));

const takePhoto = jest.mocked(photos.takePhoto);
const choosePhoto = jest.mocked(photos.choosePhoto);
const leaveTitle = 'Leave without finishing?';

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const choose = (group: string, name: string) =>
  fireEvent.press(within(screen.getByLabelText(group)).getByRole('radio', { name }));
const findHeading = (name: string) => screen.findByRole('header', { name });
const goBack = () => act(() => router.back());
const getCreated = (account = 'empty') => findSubmissionsOf(`mock-${account}`, new Date());

async function openDetails(account = 'empty') {
  await tokenStore.save(`mock-session:mock-${account}`);
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Value a device' });
  await press('Value a device');
  await findHeading('What are you selling?');
}
async function openPhotos(account?: string) {
  await openDetails(account);
  await choose('Device type', 'Smartphone');
  await choose('Does it power on?', 'Yes');
  await press('Continue to photos');
  await findHeading('Add four photos');
}
async function addAllPhotos() {
  for (const name of ['front', 'back', 'sides', 'damage']) {
    await press(`Take ${name} photo`);
    await screen.findByTestId(`${name}-photo`);
  }
}

beforeEach(async () => {
  resetMockAccounts();
  resetMockSubmissions();
  resetMockAssessments();
  setNextUpload('works');
  await tokenStore.clear();
  let count = 0;
  const ready = async () => ({ status: 'ready' as const, uri: `file:///photo-${++count}.jpg` });
  takePhoto.mockReset().mockImplementation(ready);
  choosePhoto.mockReset().mockImplementation(ready);
});
afterEach(() => jest.restoreAllMocks());

describe('Device details', () => {
  test('type and power are required, and errors clear as they are answered', async () => {
    await openDetails();
    expect(screen.queryByText('Choose a device type.')).toBeNull();
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    await press('Continue to photos');
    expect(screen.getByText('Choose a device type.')).toBeOnTheScreen();
    expect(screen.getByText('Choose whether it powers on.')).toBeOnTheScreen();
    await choose('Device type', 'Laptop');
    expect(screen.queryByText('Choose a device type.')).toBeNull();
    await press('Continue to photos');
    expect(screen.queryByText('Add four photos')).toBeNull();
    await choose('Does it power on?', 'Not sure');
    await press('Continue to photos');
    expect(await findHeading('Add four photos')).toBeOnTheScreen();
  });

  test('changing the type clears the model and storage, and changes the sizes', async () => {
    await openDetails();
    await choose('Device type', 'Smartphone');
    await choose('Does it power on?', 'No');
    await choose('Storage (optional)', '64 GB');
    await fireEvent.changeText(screen.getByLabelText('Brand (optional)'), 'Samsung');
    await fireEvent.changeText(screen.getByLabelText('Model (optional)'), 'Galaxy A12');

    await choose('Device type', 'Smartphone');
    expect(screen.getByRole('radio', { name: '64 GB' })).toBeChecked();

    await choose('Device type', 'Laptop');
    expect(screen.getByLabelText('Model (optional)')).toHaveDisplayValue('');
    expect(screen.getByLabelText('Brand (optional)')).toHaveDisplayValue('Samsung');
    expect(screen.getByRole('radio', { name: 'No' })).toBeChecked();
    expect(screen.queryByRole('radio', { name: '64 GB' })).toBeNull();
    expect(screen.getByRole('radio', { name: '2 TB' })).not.toBeChecked();
    await choose('Device type', 'Tablet');
    expect(screen.getByRole('radio', { name: '16 GB' })).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: '2 TB' })).toBeNull();
  });
});

describe('Photos', () => {
  test('a denied camera explains why, offers settings, and the gallery still works', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    takePhoto.mockResolvedValue({ status: 'denied' });
    await openPhotos();
    await press('Take front photo');
    expect(await findHeading('Allow camera access')).toBeOnTheScreen();
    await press('Open settings');
    expect(openSettings).toHaveBeenCalledTimes(1);

    await press('Take front photo');
    await findHeading('Allow camera access');
    await press('Choose from gallery');
    expect(await screen.findByTestId('front-photo')).toBeOnTheScreen();
    expect(screen.queryByText('Allow camera access')).toBeNull();
  });

  test('cancelling the camera keeps the existing photo', async () => {
    await openPhotos();
    await press('Take front photo');
    const before = (await screen.findByTestId('front-photo')).props.source;
    takePhoto.mockResolvedValueOnce({ status: 'cancelled' });
    await press('Retake front photo');
    await press('Take photo');
    await waitFor(() => expect(screen.queryByText('Front photo')).toBeNull());
    expect(screen.getByTestId('front-photo').props.source).toEqual(before);

    await press('Retake front photo');
    await press('Take photo');
    await waitFor(() =>
      expect(screen.getByTestId('front-photo').props.source).not.toEqual(before),
    );
  });

  test('a rejected file shows its message on that slot', async () => {
    const message = 'Use a JPEG, PNG or HEIC photo.';
    await openPhotos();
    choosePhoto.mockResolvedValueOnce({ status: 'rejected', message });
    await press('Upload from gallery');
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(screen.queryByTestId('front-photo')).toBeNull();
    await press('Upload from gallery');
    expect(await screen.findByTestId('front-photo')).toBeOnTheScreen();
    expect(screen.queryByText(message)).toBeNull();

    choosePhoto.mockResolvedValueOnce({ status: 'rejected', message });
    await press('Retake front photo');
    await press('Choose from gallery');
    expect(await screen.findByText(`${message} Your earlier photo is kept.`)).toBeOnTheScreen();
    expect(screen.getByTestId('front-photo')).toBeOnTheScreen();
  });

  test('No visible damage completes the last slot and is saved', async () => {
    await openPhotos();
    for (const name of ['front', 'back', 'sides']) {
      await press(`Take ${name} photo`);
      await screen.findByTestId(`${name}-photo`);
    }
    expect(screen.queryByRole('button', { name: 'Assess device' })).toBeNull();
    await press('No visible damage');
    await press('Assess device');
    expect(await findHeading('Checking your photos')).toBeOnTheScreen();
    const [submission] = getCreated();
    expect(submission.noVisibleDamage).toBe(true);
    expect(submission.photos.map(({ type }) => type)).toEqual(['front', 'back', 'sides']);
  });

  test('a damage photo replaces No visible damage', async () => {
    await openPhotos();
    await press('No visible damage');
    await press('Add damage photo');
    await press('Take photo');
    expect(await screen.findByTestId('damage-photo')).toBeOnTheScreen();
    expect(screen.queryByText('Add photo')).toBeNull();
  });

  test('a complete set can still be replaced from the gallery', async () => {
    await openPhotos();
    await addAllPhotos();
    const before = screen.getByTestId('back-photo').props.source;
    await press('Upload from gallery');
    await press('Replace back photo');
    await waitFor(() => expect(screen.getByTestId('back-photo').props.source).not.toEqual(before));
  });
});

describe('Assess device', () => {
  test('creates the submission, opens Checking, and back goes to Home', async () => {
    await openPhotos();
    await addAllPhotos();
    await press('Assess device');
    expect(await findHeading('Checking your photos')).toBeOnTheScreen();
    const [submission] = getCreated();
    expect(screen).toHavePathname(`/checking/${submission.id}`);
    expect(submission).toMatchObject({
      status: 'submitted',
      noVisibleDamage: false,
      device: { category: 'smartphone', powersOn: 'yes', storage: 'notSure' },
    });
    expect(submission.photos).toHaveLength(4);
    await goBack();
    expect(await screen.findByRole('button', { name: /^Smartphone/ })).toBeOnTheScreen();
    expect(screen.getByText('Submitted')).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');
  });

  test('appears behind See all when an older submission needs action', async () => {
    await openPhotos('consumer');
    await addAllPhotos();
    await press('Assess device');
    await findHeading('Checking your photos');
    await goBack();
    expect(await screen.findByText('See all')).toBeOnTheScreen();
    expect(getCreated('empty')).toEqual([]);
  });

  test('a double tap sends one request', async () => {
    const create = jest.spyOn(submissionsApi, 'createSubmission');
    await openPhotos();
    await addAllPhotos();
    const button = screen.getByRole('button', { name: 'Assess device' });
    await act(async () => {
      button.props.onClick?.();
      button.props.onClick?.();
    });
    await findHeading('Checking your photos');
    expect(create).toHaveBeenCalledTimes(1);
    expect(getCreated()).toHaveLength(1);
  });

  test('a failed upload keeps the photos, and Try again works', async () => {
    setNextUpload('fails');
    await openPhotos();
    await addAllPhotos();
    await press('Assess device');
    expect(await screen.findByText(/^We could not upload your photos/)).toBeOnTheScreen();
    for (const name of ['front', 'back', 'sides', 'damage']) {
      expect(screen.getByTestId(`${name}-photo`)).toBeOnTheScreen();
    }
    expect(getCreated()).toHaveLength(0);
    await press('Try again');
    await findHeading('Checking your photos');
    expect(getCreated()).toHaveLength(1);
  });

  test('trying again after a lost reply does not create a second submission', async () => {
    setNextUpload('replyLost');
    await openPhotos();
    await addAllPhotos();
    await press('Assess device');
    await screen.findByText(/^We could not upload your photos/);
    expect(getCreated()).toHaveLength(1);
    await press('Try again');
    await findHeading('Checking your photos');
    expect(getCreated()).toHaveLength(1);
  });

  test('a blurry photo must be replaced before sending again', async () => {
    setNextUpload('blurry');
    await openPhotos();
    await addAllPhotos();
    await press('Assess device');
    expect(
      await screen.findByText('Too blurry. Hold still and tap to focus.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Assess device' })).toBeNull();
    expect(getCreated()).toHaveLength(0);
    await press('Retake sides photo');
    await waitFor(() => expect(screen.queryByText(/^Too blurry/)).toBeNull());
    await press('Assess device');
    expect(await findHeading('Checking your photos')).toBeOnTheScreen();
  });

  test('the screen cannot be left while photos upload', async () => {
    jest.spyOn(submissionsApi, 'createSubmission').mockReturnValue(new Promise(() => {}));
    await openPhotos();
    await addAllPhotos();
    await press('Assess device');
    await goBack();
    await press('Close');
    expect(screen).toHavePathname('/sell/photos');
    expect(screen.queryByText(leaveTitle)).toBeNull();
  });

  test('an ended session logs out', async () => {
    jest
      .spyOn(submissionsApi, 'createSubmission')
      .mockResolvedValue({ ok: false, error: 'invalidSession' });
    await openPhotos();
    await addAllPhotos();
    await press('Assess device');
    await waitFor(() => expect(screen).toHavePathname('/'));
  });
});

describe('leaving', () => {
  test.each(['Close', 'Back'])('%s leaves at once when nothing was entered', async (name) => {
    await openDetails();
    await press(name);
    expect(await screen.findByRole('button', { name: 'Value a device' })).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');
  });

  test('the Android back button on step 1 asks first, and Keep going keeps the answers', async () => {
    await openDetails();
    await choose('Device type', 'Tablet');
    await goBack();
    expect(await findHeading(leaveTitle)).toBeOnTheScreen();
    expect(
      screen.getByText('Your photos and details for this device will not be saved.'),
    ).toBeOnTheScreen();
    await press('Keep going');
    expect(screen.queryByText(leaveTitle)).toBeNull();
    expect(screen.getByRole('radio', { name: 'Tablet' })).toBeChecked();
  });

  test('back from Photos keeps the answers and the photos', async () => {
    await openPhotos();
    await press('Take front photo');
    await screen.findByTestId('front-photo');
    await goBack();
    await waitFor(() => expect(screen).toHavePathname('/sell'));
    expect(screen.queryByText(leaveTitle)).toBeNull();
    expect(screen.getByRole('radio', { name: 'Smartphone' })).toBeChecked();
    await press('Continue to photos');
    expect(await screen.findByTestId('front-photo')).toBeOnTheScreen();
  });

  test('leaving from Photos goes to Home and forgets the draft', async () => {
    await openPhotos();
    await press('Close');
    await findHeading(leaveTitle);
    await press('Leave');
    await waitFor(() => expect(screen).toHavePathname('/home'));
    expect(getCreated()).toHaveLength(0);
    await press('Value a device');
    await findHeading('What are you selling?');
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
  });
});
