import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import {
  setNextAssessment,
  setNextOffer,
  setNextPickup,
  setNextUpdate,
  setNextUpload,
  takeNextAssessment,
  takeNextUpload,
  takeOfferProblem,
  takePickupProblem,
  takeUpdateProblem,
} from '@/api/mock/options';
import { tokenStore } from '@/auth/tokenStore';

/** Expo sets `__DEV__` to false in a production build. */
function setDevelopment(value: boolean) {
  Object.assign(globalThis, { __DEV__: value });
}
async function openProfile() {
  await tokenStore.save('mock-session:mock-empty');
  await renderRouter('./app', { initialUrl: '/profile' });
  await screen.findByRole('button', { name: 'Log out' });
}

afterEach(() => setDevelopment(true));

test('in development, Profile opens Test options with every choice', async () => {
  await openProfile();
  await fireEvent.press(screen.getByRole('button', { name: 'Test options' }));
  await screen.findByRole('header', { name: 'Test options' });
  for (const name of [
    'Identified',
    'No damage',
    'Not identified',
    'Timeout',
    'Failed',
    'No connection',
    'Asks for new photos',
    'Cannot make an offer',
    'Sends an offer',
    'Approves',
    'Declines',
    'Expired',
    'Expires on accept',
    'Missing rates',
    'Offer offline',
    'Full time window',
    'No bank account',
    'Pickup offline',
    'Agent has started',
    'Wrong revised price',
    'Update offline',
    'Slow answer',
    'Assistant offline',
    'Profile offline',
    'Map fails',
    'No pickups',
    'All collected',
    'Agent offline',
  ]) {
    expect(screen.getByRole('radio', { name })).toBeOnTheScreen();
  }
  await fireEvent.press(screen.getByRole('radio', { name: 'Timeout' }));
  expect(takeNextAssessment()).toBe('slow');
  expect(takeNextAssessment()).toBe('identified');
});

test('in production, Profile has no button for it', async () => {
  setDevelopment(false);
  await openProfile();
  expect(screen.queryByText('Test options')).toBeNull();
  expect(screen.queryByText('Component screen')).toBeNull();
});

test('in production, its address does not open it', async () => {
  setDevelopment(false);
  await tokenStore.save('mock-session:mock-empty');
  await renderRouter('./app', { initialUrl: '/dev/test-options' });
  await act(() => jest.advanceTimersByTimeAsync(2000));
  expect(screen.queryByText('Test options')).toBeNull();
  expect(screen.queryByText('Next assessment')).toBeNull();
});

test('in production, a choice has no effect', () => {
  setDevelopment(false);
  setNextAssessment('fails');
  setNextUpload('fails');
  setNextOffer('noRates');
  setNextPickup('noBankAccount');
  setNextUpdate('agentStarted');
  expect(takeUpdateProblem('agentStarted')).toBe(false);
  expect(takeOfferProblem('noRates')).toBe(false);
  expect(takePickupProblem('noBankAccount')).toBe(false);
  expect(takeNextAssessment()).toBe('identified');
  expect(takeNextUpload()).toBe('works');
});
