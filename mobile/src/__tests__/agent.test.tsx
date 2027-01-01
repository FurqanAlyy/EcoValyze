import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { AppState, Linking } from 'react-native';

import * as agentApi from '@/api/agent';
import { resetMockAccounts } from '@/api/mock/accounts';
import { setNextAgent } from '@/api/mock/options';
import { resetMockPickups, setCancelled } from '@/api/mock/pickups';
import { findSubmission, resetMockSubmissions } from '@/api/mock/submissions';
import { tokenStore } from '@/auth/tokenStore';

const visit = (number: number) => `mock-submission-2050${number}`;
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const pressTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const findHeading = (name: string) => screen.findByRole('header', { name });
function cancel(number: number) {
  const submission = findSubmission(`mock-visit-${number}`, visit(number), new Date());
  if (submission) setCancelled(submission, new Date());
}

async function openPickups(account = 'agent') {
  await tokenStore.save(`mock-session:mock-${account}`);
  await renderRouter('./app', { initialUrl: '/' });
  await findHeading('Today’s pickups');
  await waitFor(() => expect(screen.queryByLabelText('Loading your pickups')).toBeNull());
}
async function openRoute() {
  await openPickups();
  await pressTab('Route');
  await screen.findByText(/km total$/);
}
async function openNext() {
  await openPickups();
  await press('Open next pickup');
  await findHeading('Nadia Rehman');
}

beforeEach(() => {
  // It is already a mock in tests, so its calls are kept between them.
  jest.mocked(Linking.openURL).mockClear();
  resetMockAccounts();
  resetMockSubmissions();
  resetMockPickups();
  setNextAgent('works');
});
afterEach(() => jest.restoreAllMocks());

describe('Today’s pickups', () => {
  test('lists the stops in order with their status and the progress', async () => {
    await openPickups();
    expect(screen.getByText('2 of 6 collected')).toBeOnTheScreen();
    expect(screen.getAllByText('Collected')).toHaveLength(2);
    expect(screen.getByText('Next')).toBeOnTheScreen();
    expect(screen.getByText('Location missing')).toBeOnTheScreen();
    const names = screen
      .getAllByText(/^(Model|Garden|Johar|Wapda) Town$|^Township$|^Gulberg$/)
      .map((element) => element.props.children);
    expect(names).toEqual([
      'Model Town',
      'Garden Town',
      'Johar Town',
      'Wapda Town',
      'Township',
      'Gulberg',
    ]);
  });

  test('no pickups today', async () => {
    setNextAgent('noPickups');
    await openPickups();
    expect(screen.getByText('No pickups today')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Open next pickup' })).toBeNull();
  });

  test('all collected', async () => {
    setNextAgent('allCollected');
    await openPickups();
    expect(screen.getByText('All 6 collected')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Open next pickup' })).toBeNull();
  });

  test('a connection error can be tried again', async () => {
    setNextAgent('noConnection');
    await tokenStore.save('mock-session:mock-agent');
    await renderRouter('./app', { initialUrl: '/' });
    await findHeading('We could not connect');
    await press('Try again');
    expect(await screen.findByText('2 of 6 collected')).toBeOnTheScreen();
  });

  test('shows a cancellation when the agent returns to the list', async () => {
    await openPickups();
    await pressTab('Profile');
    cancel(3);
    await pressTab('Pickups');
    expect(await screen.findByText('Cancelled by customer')).toBeOnTheScreen();
    expect(screen.getByText('2 of 5 collected')).toBeOnTheScreen();
    await press(/Cancelled by customer/);
    await findHeading('Nadia Rehman');
    for (const name of ['Start verification', /^Call/, 'Navigate']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
  });

  test('loads again when the agent comes back from another app', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    await openPickups();
    cancel(3);
    await act(async () => {
      for (const [event, listener] of listen.mock.calls) {
        if (event === 'change') listener('active');
      }
      await jest.advanceTimersByTimeAsync(10);
    });
    expect(await screen.findByText('Cancelled by customer')).toBeOnTheScreen();
  });
});

describe('Route', () => {
  test('shows the map, the total and the next stop', async () => {
    await openRoute();
    expect(screen.getByLabelText('Map of today’s route')).toBeOnTheScreen();
    expect(screen.getByText('Stop 5 not included')).toBeOnTheScreen();
    expect(screen.getByText(/^Next stop, 3 of 6$/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Stop 3, Johar Town, next' })).toBeSelected();
    await press('Stop 4, Wapda Town, scheduled');
    expect(screen.getByText('House 87, Block F1')).toBeOnTheScreen();
    expect(screen.getByText(/^[\d.]+ km after stop 3$/)).toBeOnTheScreen();
    await press('Pickup details');
    await findHeading('Omar Sheikh');
    await press('Back');
    expect(await findHeading('Today’s pickups')).toBeOnTheScreen();
  });

  test('when the map fails, the list still lets the agent work', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No app'));
    await openPickups();
    setNextAgent('mapFails');
    await pressTab('Route');
    expect(await screen.findByText(/^The map could not load/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Map of today’s route')).toBeNull();
    await press(/Wapda Town/);
    expect(screen.getByText('House 87, Block F1')).toBeOnTheScreen();
    await press('Navigate');
    expect(open).toHaveBeenCalled();
    await press('Pickup details');
    expect(await findHeading('Omar Sheikh')).toBeOnTheScreen();
  });

  test('Navigate sends only the coordinates', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await openRoute();
    await press('Navigate');
    expect(open).toHaveBeenCalledTimes(1);
    const [url] = open.mock.calls[0];
    expect(decodeURIComponent(url)).toMatch(/31\.4\d+,74\.2\d+/);
    expect(decodeURIComponent(url)).not.toMatch(/Nadia|0313|House|Johar/);
  });

  test('Navigate shows the address when no maps app opens', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No app'));
    await openRoute();
    await press('Navigate');
    expect(
      await screen.findByText(
        'We could not open a maps app. Go to House 42, Block G, Johar Town.',
      ),
    ).toBeOnTheScreen();
  });

  test('a missing location: call, enter the address, and the route includes it', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await openPickups();
    await press(/Location missing/);
    await screen.findByText(/The customer wrote “near Akbar Chowk”/);
    expect(screen).toHavePathname('/agent/route');
    await press('Call Bushra Anwar');
    expect(open).toHaveBeenCalledWith('tel:03150000000');
    await press('Enter address');
    await press('Save address');
    expect(screen.getByText('Enter the house number and street.')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('House number and street'), 'House 9');
    setNextAgent('noConnection');
    await press('Save address');
    expect(await screen.findByText(/^We could not connect/)).toBeOnTheScreen();
    await press('Save address');
    expect(await screen.findByText('House 9')).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByText('Stop 5 not included')).toBeNull());
    expect(screen.getByRole('button', { name: 'Navigate' })).toBeOnTheScreen();
  });

  test('no stops, and all collected', async () => {
    await openPickups();
    setNextAgent('noPickups');
    await pressTab('Route');
    expect(await screen.findByText('No stops today')).toBeOnTheScreen();
    await pressTab('Profile');
    setNextAgent('allCollected');
    await pressTab('Route');
    expect(await screen.findByText('All 6 collected')).toBeOnTheScreen();
  });
});

describe('Pickup details', () => {
  test('shows what the visit needs', async () => {
    await openNext();
    for (const text of [
      'Pickup 3 of 6',
      'House 42, Block G, Johar Town',
      '64 GB',
      'Lower left corner',
      'PKR 1,250',
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
  });

  test('a photo opens full size', async () => {
    await openNext();
    await press('Customer photo, back');
    expect(screen.getByText('Customer photo, back, 2 of 4')).toBeOnTheScreen();
    await press('Next photo');
    expect(screen.getByText('Customer photo, side, 3 of 4')).toBeOnTheScreen();
    await press('Close');
    expect(screen.queryByText(/of 4$/)).toBeNull();
  });

  test('starts once on a double tap, and then continues', async () => {
    const start = jest.spyOn(agentApi, 'startVerification');
    await openNext();
    const button = screen.getByRole('button', { name: 'Start verification' });
    await act(async () => {
      button.props.onClick?.();
      button.props.onClick?.();
    });
    await findHeading('Verify device');
    expect(start).toHaveBeenCalledTimes(1);
    await press('Back');
    await press('Continue verification');
    await findHeading('Verify device');
    expect(start).toHaveBeenCalledTimes(1);
  });

  test('a failed start can be tried again', async () => {
    await openNext();
    setNextAgent('noConnection');
    await press('Start verification');
    expect(await screen.findByText(/^We could not connect/)).toBeOnTheScreen();
    await press('Start verification');
    expect(await findHeading('Verify device')).toBeOnTheScreen();
  });

  test('a customer who cancelled just before Start stops it', async () => {
    await openNext();
    cancel(3);
    await press('Start verification');
    expect(await screen.findByText('Cancelled by customer')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Start verification' })).toBeNull();
    expect(screen.queryByRole('header', { name: 'Verify device' })).toBeNull();
  });

  test('a pickup of another agent does not open', async () => {
    await openPickups('agent-2');
    await act(() => router.push({ pathname: '/agent/pickups/[id]', params: { id: visit(3) } }));
    expect(await screen.findByText('Not on your list today')).toBeOnTheScreen();
    expect(screen.queryByText('Nadia Rehman')).toBeNull();
  });

  test('the customer sees their options lock', async () => {
    await openNext();
    await press('Start verification');
    await findHeading('Verify device');
    await act(async () => {
      await tokenStore.save('mock-session:mock-visit-3');
    });
    await screen.unmount();
    await renderRouter('./app', { initialUrl: '/' });
    await screen.findByRole('button', { name: 'Value a device' });
    await act(() =>
      router.push({
        pathname: '/(consumer)/(tabs)/(submissions)/submissions/[id]',
        params: { id: visit(3) },
      }),
    );
    expect(await screen.findByText('The agent is checking your device')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Cancel pickup' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Change pickup time' })).toBeNull();
  });
});

describe('Profile', () => {
  test('shows the details and today’s total, and Help calls support', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await openPickups();
    await pressTab('Profile');
    for (const text of [
      'Bilal Ahmed',
      'EV-A118',
      '0301 0000000',
      'PKR 5,650',
      'Value of 2 devices collected, 4 pickups left',
    ]) {
      expect(await screen.findByText(text)).toBeOnTheScreen();
    }
    await press(/^Help/);
    await waitFor(() => expect(open).toHaveBeenCalledWith('tel:04200000000'));
  });

  test('log out asks first', async () => {
    await openPickups();
    await pressTab('Profile');
    await press('Log out');
    await press('Stay logged in');
    expect(await tokenStore.read()).not.toBeNull();
    await press('Log out');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Log out' }).slice(-1)[0]);
    await findHeading('EcoValyze');
    expect(await tokenStore.read()).toBeNull();
  });
});
