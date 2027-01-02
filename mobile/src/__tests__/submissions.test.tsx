import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import { resetMockAccounts } from '@/api/mock/accounts';
import { resetMockAssessments } from '@/api/mock/assessments';
import { setNextPickup, setNextUpdate } from '@/api/mock/options';
import { resetMockPickups } from '@/api/mock/pickups';
import { findSubmissionsOf, resetMockSubmissions } from '@/api/mock/submissions';
import * as pickupsApi from '@/api/pickups';
import * as submissionsApi from '@/api/submissions';
import { tokenStore } from '@/auth/tokenStore';
import { formatDate } from '@/utils/pakistanTime';

const tooLate =
  'The agent has started checking your device, so this pickup can no longer be changed or cancelled.';
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const pressTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const pick = (name: string) => fireEvent.press(screen.getByRole('radio', { name }));
const findHeading = (name: string) => screen.findByRole('header', { name });
const find = (number: number, account = 'statuses') =>
  findSubmissionsOf(`mock-${account}`, new Date()).find(({ id }) => id.endsWith(`${number}`));

async function openList(account: string) {
  await tokenStore.save(`mock-session:mock-${account}`);
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Value a device' });
  await pressTab('Submissions');
  await waitFor(() => expect(screen.queryByLabelText('Loading your submissions')).toBeNull());
}
async function openDetails(number: number, account = 'statuses') {
  await tokenStore.save(`mock-session:mock-${account}`);
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Value a device' });
  await pressTab('Submissions');
  await act(() =>
    router.push({
      pathname: '/(consumer)/(tabs)/(submissions)/submissions/[id]',
      params: { id: `mock-submission-${number}` },
    }),
  );
  await findHeading('Status');
}

beforeEach(() => {
  resetMockAccounts();
  resetMockSubmissions();
  resetMockAssessments();
  resetMockPickups();
  setNextUpdate('works');
  setNextPickup('works');
});
afterEach(() => jest.restoreAllMocks());

describe('My submissions', () => {
  test('lists, filters and searches', async () => {
    await openList('consumer');
    expect(screen.getByText('Approval needed')).toBeOnTheScreen();
    const paidAt = find(20377, 'consumer')?.payment?.paidAt ?? '';
    expect(screen.getByText(formatDate(paidAt))).toBeOnTheScreen();
    await pick('Declined');
    expect(screen.getByRole('radio', { name: 'Declined' })).toBeChecked();
    expect(screen.getByText('Oppo A54')).toBeOnTheScreen();
    expect(screen.queryByText('HP Pavilion 15')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Search by model'), 'galaxy');
    expect(screen.getByText('No matches')).toBeOnTheScreen();
    expect(screen.getByText('Check the spelling or choose another filter.')).toBeOnTheScreen();
    await pick('All');
    expect(screen.getByText('Samsung Galaxy A12')).toBeOnTheScreen();
    expect(screen.getByText('Samsung Galaxy Tab A7')).toBeOnTheScreen();
  });

  test('a user without submissions sees the empty state', async () => {
    await openList('empty');
    expect(screen.getByText('No submissions yet')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Search by model')).toBeNull();
    await press('Value a device');
    expect(screen).toHavePathname('/sell');
  });

  test.each([
    ['consumer', /Samsung Galaxy A12/, '/submissions/mock-submission-20418/revised-offer'],
    ['consumer', /HP Pavilion 15/, '/submissions/mock-submission-20377'],
    ['several', /Infinix Hot 10/, '/offer/mock-submission-20421'],
    ['several', /Lenovo Tab M8/, '/checking/mock-submission-20429'],
    ['newest', /Infinix Hot 10/, '/offer/mock-submission-20417'],
    ['newest', /Galaxy Tab A7/, '/submissions/mock-submission-20430'],
  ])('%s: %s opens its screen, and back returns to the list', async (account, row, path) => {
    await openList(account);
    await press(row);
    expect(screen).toHavePathname(path);
    await act(() => router.back());
    expect(screen).toHavePathname('/submissions');
  });

  test('a failed load offers Try again', async () => {
    jest
      .spyOn(submissionsApi, 'getSubmissions')
      .mockResolvedValueOnce({ ok: true, data: [] })
      .mockResolvedValueOnce({ ok: false, error: 'network' });
    await openList('consumer');
    await findHeading('We could not connect');
    await press('Try again');
    expect(await screen.findByText('HP Pavilion 15')).toBeOnTheScreen();
  });
});

describe('Submission details', () => {
  const buttons = ['Call agent', 'Change pickup time', 'Cancel pickup', 'Value again'];
  test.each<[string, number, string[], string[]]>([
    ['under review', 20401, ['A person is checking your photos'], []],
    ['scheduled, no agent', 20400, ['PKR 1,600'], ['Change pickup time', 'Cancel pickup']],
    [
      'scheduled, with an agent',
      20399,
      ['512 GB, powers on, worn keyboard', 'Reference EV-20399'],
      ['Call agent', 'Change pickup time', 'Cancel pickup'],
    ],
    ['agent has started', 20398, ['The agent is checking your device'], ['Call agent']],
    ['revised offer approved', 20397, ['PKR 780'], ['Call agent']],
    ['device verified', 20396, ['Bank transfer to account ending 3316'], []],
    ['paid', 20395, ['Meezan Bank, ending 3316', 'EVT-770118'], []],
    ['declined', 20394, ['Your reason', 'Price is too low', 'Offer made'], ['Value again']],
    ['revised offer declined', 20393, ['PKR 780', 'Revised offer declined'], ['Value again']],
    ['cancelled', 20392, ['Cancelled on', 'Pickup cancelled'], ['Value again']],
  ])('%s', async (_name, number, texts, shown) => {
    await openDetails(number);
    for (const text of texts) expect(screen.getAllByText(text).length).toBeGreaterThan(0);
    for (const name of buttons) {
      const button = screen.queryByRole('button', { name });
      if (shown.includes(name)) expect(button).toBeOnTheScreen();
      else expect(button).toBeNull();
    }
  });

  test('Ask a question opens the assistant for that device', async () => {
    await openDetails(20401);
    await press('Ask a question');
    expect(await findHeading('Assistant')).toBeOnTheScreen();
    expect(await screen.findByText(/^About your .*, EV-20401$/)).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Profile' })).toBeSelected();
  });

  test('Call agent opens the dialler, or shows the number', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined);
    await openDetails(20399);
    await press('Call agent');
    expect(open).toHaveBeenCalledWith('tel:03090000000');
    open.mockRejectedValueOnce(new Error('No phone app'));
    await press('Call agent');
    expect(
      await screen.findByText('We could not open the phone app. Call 0309 0000000.'),
    ).toBeOnTheScreen();
  });
});

describe('Cancel pickup', () => {
  test('asks first, and Keep pickup changes nothing', async () => {
    const cancel = jest.spyOn(pickupsApi, 'cancelPickup');
    await openDetails(20399);
    await press('Cancel pickup');
    expect(await findHeading('Cancel this pickup?')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'There is no charge and you keep your laptop. Your offer of PKR 9,400 closes.',
      ),
    ).toBeOnTheScreen();
    await press('Keep pickup');
    expect(screen.queryByText('Cancel this pickup?')).toBeNull();
    expect(cancel).not.toHaveBeenCalled();
  });

  test('a double tap cancels once and shows the cancelled version', async () => {
    const cancel = jest.spyOn(pickupsApi, 'cancelPickup');
    await openDetails(20399);
    await press('Cancel pickup');
    await findHeading('Cancel this pickup?');
    const all = screen.getAllByRole('button', { name: 'Cancel pickup' });
    const confirm = all[all.length - 1];
    await act(async () => {
      confirm.props.onClick?.();
      confirm.props.onClick?.();
    });
    expect(await screen.findByText('Pickup cancelled')).toBeOnTheScreen();
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Cancel this pickup?')).toBeNull();
    expect(screen.getByRole('button', { name: 'Value again' })).toBeOnTheScreen();
    await press('Back');
    await pick('Declined');
    expect(await screen.findByText('HP Pavilion 15')).toBeOnTheScreen();
  });

  test('is refused when the agent has just started', async () => {
    await openDetails(20399);
    await press('Cancel pickup');
    await findHeading('Cancel this pickup?');
    setNextUpdate('agentStarted');
    const all = screen.getAllByRole('button', { name: 'Cancel pickup' });
    await fireEvent.press(all[all.length - 1]);
    expect(await screen.findByText(tooLate)).toBeOnTheScreen();
    expect(await screen.findByText('The agent is checking your device')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Cancel pickup' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Change pickup time' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Call agent' })).toBeOnTheScreen();
    expect(find(20399)?.status).toBe('pickupScheduled');
  });
});

describe('Change pickup time', () => {
  async function openChange() {
    await openDetails(20399);
    await press('Change pickup time');
    await findHeading('Change pickup time');
    await findHeading('Summary');
  }

  test('starts with the current pickup, and saving returns to the details', async () => {
    await openChange();
    expect(screen.getByLabelText('Address')).toHaveDisplayValue('House 42, Block G');
    expect(screen.queryByText('Step 5 of 5')).toBeNull();
    expect(screen.getByRole('radio', { name: '2–4 pm' })).toBeChecked();
    await pick('5–7 pm');
    await press('Confirm new time');
    await findHeading('Submission details');
    expect(screen).toHavePathname('/submissions/mock-submission-20399');
    expect(await screen.findByText(/, 5–7 pm$/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Call agent' })).toBeNull();
    await act(() => router.back());
    expect(screen).toHavePathname('/submissions');
  });

  test('a full window shows the message and keeps the old pickup', async () => {
    await openChange();
    await pick('5–7 pm');
    setNextPickup('fullWindow');
    await press('Confirm new time');
    expect(
      await screen.findByText('That time is no longer available. Choose another one.'),
    ).toBeOnTheScreen();
    expect(find(20399)?.pickup?.agentName).toBe('Kamran Ali');
  });

  test('is refused when the agent has just started', async () => {
    await openChange();
    await pick('5–7 pm');
    setNextUpdate('agentStarted');
    await press('Confirm new time');
    expect(await screen.findByText(tooLate)).toBeOnTheScreen();
    await press('Back');
    expect(await screen.findByText('The agent is checking your device')).toBeOnTheScreen();
  });

  test('cannot be opened once the agent has started', async () => {
    await openDetails(20398);
    await act(() =>
      router.push({ pathname: '/schedule/[id]', params: { id: 'mock-submission-20398' } }),
    );
    await waitFor(() => expect(screen).toHavePathname('/submissions/mock-submission-20398'));
  });
});
