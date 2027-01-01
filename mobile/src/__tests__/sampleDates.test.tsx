// The demo must work on any day, so the main screens run on three different dates.
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { resetMockAccounts } from '@/api/mock/accounts';
import { setNextAgent } from '@/api/mock/options';
import { resetMockPickups } from '@/api/mock/pickups';
import { resetMockSubmissions } from '@/api/mock/submissions';
import { tokenStore } from '@/auth/tokenStore';
import { formatWeekday } from '@/utils/pakistanTime';

const dates = [
  ['a Sunday just after midnight, in a new year', '2028-01-02T00:00:30+05:00', '2028-01-02'],
  ['the last evening of a year', '2027-12-31T23:30:00+05:00', '2027-12-31'],
  ['a leap day, before the time of the design', '2028-02-29T11:35:00+05:00', '2028-02-29'],
] as const;

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const pressTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));

/** Rendering sets the clock back to now, so it is moved before logging in. */
async function logInOn(now: string, email: string, password: string) {
  await renderRouter('./app', { initialUrl: '/' });
  jest.setSystemTime(new Date(now));
  await press('Log in');
  await screen.findByRole('header', { name: 'Log in' });
  await fireEvent.changeText(screen.getByLabelText('Email'), email);
  await fireEvent.changeText(screen.getByLabelText('Password'), password);
  await press('Log in');
}

beforeEach(async () => {
  resetMockAccounts();
  resetMockSubmissions();
  resetMockPickups();
  setNextAgent('works');
  await tokenStore.clear();
});

describe.each(dates)('on %s', (_name, now, today) => {
  test('the customer sees the revised offer under Today', async () => {
    await logInOn(now, 'consumer@example.com', 'Consumer1');
    expect(await screen.findByText('Revised offer: PKR 1,050')).toBeOnTheScreen();
    await press('Notifications, 1 unread');
    expect(await screen.findByRole('header', { name: 'Today' })).toBeOnTheScreen();
    await press(/^Unread\. Revised offer: PKR 1,050/);
    expect(await screen.findByText(`${formatWeekday(today)}, 11 am–1 pm`)).toBeOnTheScreen();
  });

  test('the agent sees today’s pickups and the route', async () => {
    await logInOn(now, 'agent@example.com', 'Agent1234');
    expect(await screen.findByText('2 of 6 collected')).toBeOnTheScreen();
    expect(screen.getByText(formatWeekday(today))).toBeOnTheScreen();
    await pressTab('Route');
    expect(await screen.findByText('Stop 5 not included')).toBeOnTheScreen();
    await pressTab('Pickups');
    await press('Open next pickup');
    await screen.findByRole('header', { name: 'Nadia Rehman' });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Start verification' })).toBeEnabled(),
    );
  });
});
