import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import * as authApi from '@/api/auth';
import { resetMockAccounts } from '@/api/mock/accounts';
import { resetMockSubmissions } from '@/api/mock/submissions';
import { tokenStore } from '@/auth/tokenStore';

const inUse = 'This email already has an account. Log in or use another email.';
const noConnection = 'We could not connect. Check your internet and try again.';
const wrongLogin = 'The email or password is not correct.';

const startApp = (initialUrl = '/') => renderRouter('./app', { initialUrl });
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const consumerHome = /^Good (morning|afternoon|evening), /;
const agentHome = 'Today’s pickups';
const waitForHeading = (name: string | RegExp) => screen.findByRole('header', { name });

async function logOut() {
  await fireEvent.press(screen.getByRole('tab', { name: 'Profile' }));
  await press('Log out');
  await screen.findByRole('header', { name: 'Log out?' });
  await fireEvent.press(screen.getAllByRole('button', { name: 'Log out' }).slice(-1)[0]);
}

async function logIn(email: string, password: string) {
  await press('Log in');
  await waitForHeading('Log in');
  await type('Email', email);
  await type('Password', password);
  await press('Log in');
}

async function fillRegister(email: string) {
  await press('Create account');
  await waitForHeading('Create account');
  await type('Full name', 'Sana Malik');
  await type('Email', email);
  await type('Phone', '0300 1111111');
  await type('Password', 'Lahore2026');
}

beforeEach(async () => {
  resetMockAccounts();
  resetMockSubmissions();
  await tokenStore.clear();
});
afterEach(() => jest.restoreAllMocks());

describe('launch', () => {
  test('shows onboarding when there is no saved token', async () => {
    await startApp();
    expect(await waitForHeading('EcoValyze')).toBeOnTheScreen();
  });

  test('opens the home screen when the saved token is valid', async () => {
    await tokenStore.save('mock-session:mock-agent');
    await startApp();
    expect(await waitForHeading(agentHome)).toBeOnTheScreen();
  });

  test('clears an invalid token and shows onboarding', async () => {
    await tokenStore.save('mock-session:lost-after-reload');
    await startApp();
    expect(await waitForHeading('EcoValyze')).toBeOnTheScreen();
    expect(await tokenStore.read()).toBeNull();
  });

  test('keeps the token after a connection failure, then logs in on Try again', async () => {
    await tokenStore.save('mock-session:mock-consumer');
    jest.spyOn(authApi, 'restoreSession').mockResolvedValueOnce({ ok: false, error: 'network' });
    await startApp();
    expect(await waitForHeading('We could not connect')).toBeOnTheScreen();
    expect(await tokenStore.read()).toBe('mock-session:mock-consumer');
    await press('Try again');
    expect(await waitForHeading(consumerHome)).toBeOnTheScreen();
  });
});

describe('register', () => {
  test('shows errors only after the first submit, then updates them', async () => {
    await startApp();
    await waitForHeading('EcoValyze');
    await press('Create account');
    await waitForHeading('Create account');
    await type('Phone', '0300');
    expect(screen.queryByRole('alert')).toBeNull();

    await press('Create account');
    expect(screen.getByText('Enter your full name.')).toBeOnTheScreen();
    expect(screen.getByText('Use a password that meets all three rules.')).toBeOnTheScreen();

    await type('Phone', '0300 000000');
    expect(screen.getByText('This number is 1 digit short. Enter 11 digits.')).toBeOnTheScreen();
    await type('Full name', 'Sana Malik');
    expect(screen.queryByText('Enter your full name.')).toBeNull();
  });

  test('registers, verifies, logs out and logs in again as a consumer', async () => {
    await startApp();
    await waitForHeading('EcoValyze');
    await fillRegister('sana@example.com');
    await press('Create account');
    await waitForHeading('Verify your email');
    expect(screen.getByText('Step 2 of 2')).toBeOnTheScreen();

    await type('Code', '123456');
    await press('Verify email');
    await waitForHeading(consumerHome);

    await logOut();
    await waitForHeading('EcoValyze');
    await logIn('sana@example.com', 'Lahore2026');
    expect(await waitForHeading(consumerHome)).toBeOnTheScreen();
  });

  test('shows an email already in use below the field, until it changes', async () => {
    await startApp();
    await waitForHeading('EcoValyze');
    await fillRegister('Consumer@example.com');
    await press('Create account');
    expect(await screen.findByText(inUse)).toBeOnTheScreen();
    await type('Email', 'sana@example.com');
    expect(screen.queryByText(inUse)).toBeNull();
  });

  test('shows a connection error', async () => {
    await startApp();
    await waitForHeading('EcoValyze');
    await fillRegister('offline@example.com');
    await press('Create account');
    expect(await screen.findByText(noConnection)).toBeOnTheScreen();
  });
});

describe('verify email', () => {
  async function openFromLogIn() {
    await startApp();
    await waitForHeading('EcoValyze');
    await logIn('unverified@example.com', 'Unverified1');
    await waitForHeading('Verify your email');
  }

  test('an unverified log in goes here, without the step count', async () => {
    await openFromLogIn();
    expect(screen.getByText('unverified@example.com')).toBeOnTheScreen();
    expect(screen.queryByText('Step 2 of 2')).toBeNull();
    expect(await tokenStore.read()).toBeNull();
  });

  test.each([
    ['482', 'Enter all 6 digits.'],
    ['999999', 'This code is not correct. Check it and try again.'],
    ['000000', 'This code has expired. Request a new one.'],
  ])('the code %s shows "%s"', async (code, message) => {
    await openFromLogIn();
    await type('Code', code);
    await press('Verify email');
    expect(await screen.findByText(message)).toBeOnTheScreen();
  });

  test('the code can be resent when the timer ends, which restarts it', async () => {
    await openFromLogIn();
    expect(screen.queryByRole('button', { name: 'Resend code' })).toBeNull();
    await type('Code', '482');
    await act(() => jest.advanceTimersByTime(60_000));
    await press('Resend code');
    expect(await screen.findByText(/^Resend code in 0:5\d$/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Code')).toHaveDisplayValue('');
  });

  test('changing to a used email shows the same error as Register', async () => {
    await openFromLogIn();
    await press('Change email');
    await type('New email', 'consumer@example.com');
    await press('Send new code');
    expect(await screen.findByText(inUse)).toBeOnTheScreen();
  });

  test('changing to a new email sends the code there', async () => {
    await openFromLogIn();
    await type('Code', '482');
    await press('Change email');
    await type('New email', 'new@example.com');
    await press('Send new code');
    expect(await screen.findByText('new@example.com')).toBeOnTheScreen();
    expect(screen.getByLabelText('Code')).toHaveDisplayValue('');
    expect(screen.getByText(/^Resend code in 0:5\d$/)).toBeOnTheScreen();
  });
});

describe('log in', () => {
  test.each([
    ['a wrong password', 'consumer@example.com', 'Wrong1234'],
    ['an unknown email', 'nobody@example.com', 'Consumer1'],
    ['an unverified account with a wrong password', 'unverified@example.com', 'Wrong1234'],
  ])('shows one general message for %s', async (_name, email, password) => {
    await startApp();
    await waitForHeading('EcoValyze');
    await logIn(email, password);
    expect(await screen.findByText(wrongLogin)).toBeOnTheScreen();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  test('shows a connection error', async () => {
    await startApp();
    await waitForHeading('EcoValyze');
    await logIn('offline@example.com', 'Anything1');
    expect(await screen.findByText(noConnection)).toBeOnTheScreen();
  });

  test('sends one request for repeat taps', async () => {
    const request = jest.spyOn(authApi, 'logIn').mockReturnValue(new Promise(() => {}));
    await startApp();
    await waitForHeading('EcoValyze');
    await logIn('consumer@example.com', 'Consumer1');
    expect(screen.getByRole('button', { name: 'Log in' })).toBeBusy();
    await press('Log in');
    await fireEvent(screen.getByLabelText('Password'), 'submitEditing');
    expect(request).toHaveBeenCalledTimes(1);
  });
});

describe('roles and log out', () => {
  test.each([
    ['consumer@example.com', 'Consumer1', consumerHome, '/home', '/agent/pickups'],
    ['agent@example.com', 'Agent1234', agentHome, '/agent/pickups', '/home'],
  ] as const)('%s opens its own home only', async (email, password, heading, own, other) => {
    await startApp();
    await waitForHeading('EcoValyze');
    await logIn(email, password);
    await waitForHeading(heading);
    expect(screen).toHavePathname(own);

    for (const path of [other, '/login'] as const) {
      await waitFor(() => router.navigate(path));
      expect(screen).toHavePathname(own);
    }
  });

  test('a protected link opens onboarding when logged out', async () => {
    await startApp('/home');
    expect(await waitForHeading('EcoValyze')).toBeOnTheScreen();
  });

  test('log out clears the token and leaves nothing to go back to', async () => {
    await startApp();
    await waitForHeading('EcoValyze');
    await logIn('consumer@example.com', 'Consumer1');
    await waitForHeading(consumerHome);
    expect(await tokenStore.read()).toBe('mock-session:mock-consumer');

    await logOut();
    await waitForHeading('EcoValyze');
    expect(await tokenStore.read()).toBeNull();
    expect(router.canGoBack()).toBe(false);
  });
});

describe('password reset', () => {
  async function requestReset(email: string) {
    await startApp();
    await waitForHeading('EcoValyze');
    await press('Log in');
    await press('Forgot password?');
    await waitForHeading('Reset password');
    await type('Email', email);
    await press('Send reset link');
  }

  test.each(['consumer@example.com', 'nobody@example.com'])(
    'shows the same message for %s',
    async (email) => {
      await requestReset(email);
      await waitForHeading('Check your email');
      expect(
        screen.getByText(
          `If ${email} has an account, a reset link is on its way. It works for 30 minutes.`,
        ),
      ).toBeOnTheScreen();
    },
  );

  test('shows a connection error', async () => {
    await requestReset('offline@example.com');
    expect(await screen.findByText(noConnection)).toBeOnTheScreen();
  });

  test('sets a new password that then works', async () => {
    await requestReset('consumer@example.com');
    await waitForHeading('Check your email');
    await press('Open email app');
    await waitForHeading('Set a new password');
    await type('New password', 'Changed2027');
    await type('Confirm new password', 'Changed');
    await press('Save new password');
    expect(screen.getByText('The passwords do not match.')).toBeOnTheScreen();
    await type('Confirm new password', 'Changed2027');
    await press('Save new password');

    await waitForHeading('Log in');
    expect(screen).toHavePathname('/login');
    await type('Email', 'consumer@example.com');
    await type('Password', 'Changed2027');
    await press('Log in');
    expect(await waitForHeading(consumerHome)).toBeOnTheScreen();
  });

  test('an expired link offers a new, empty request', async () => {
    await requestReset('expired@example.com');
    await waitForHeading('Check your email');
    await press('Open email app');
    await waitForHeading('This link has expired');
    await press('Request a new link');
    await waitForHeading('Reset password');
    expect(screen.getByLabelText('Email')).toHaveDisplayValue('');
  });
});
