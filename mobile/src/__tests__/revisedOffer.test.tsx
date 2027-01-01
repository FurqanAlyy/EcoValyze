import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { resetMockAccounts } from '@/api/mock/accounts';
import { resetMockAssessments } from '@/api/mock/assessments';
import { setNextUpdate } from '@/api/mock/options';
import { findSubmission, resetMockSubmissions } from '@/api/mock/submissions';
import * as notificationsApi from '@/api/notifications';
import * as offersApi from '@/api/offers';
import { tokenStore } from '@/auth/tokenStore';
import { formatWeekday, toIsoDate } from '@/utils/pakistanTime';

const id = 'mock-submission-20418';
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const findHeading = (name: string) => screen.findByRole('header', { name });
/** A day in Pakistan, counted from today. */
const getDate = (days: number) => toIsoDate(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
const getSaved = () => findSubmission('mock-consumer', id, new Date());

async function openHome(account = 'consumer') {
  await tokenStore.save(`mock-session:mock-${account}`);
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Value a device' });
}
async function openRevised() {
  await openHome();
  await screen.findByText('Revised offer: PKR 1,050');
  await press(/^Revised offer: /);
  await findHeading('Agent found a cracked back');
}
async function openNotifications(account?: string) {
  await openHome(account);
  await press(/^Notifications/);
  await waitFor(() => expect(screen.queryByLabelText('Loading your notifications')).toBeNull());
}

beforeEach(() => {
  resetMockAccounts();
  resetMockSubmissions();
  resetMockAssessments();
  setNextUpdate('works');
});
afterEach(() => jest.restoreAllMocks());

describe('Revised offer', () => {
  test('shows the photo, the reason and a price that adds up', async () => {
    await openRevised();
    expect(screen.getByLabelText('Photo by the agent: a cracked back')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'The back cover is cracked near the camera. It was not visible in your photos. Kamran Ali took this photo at pickup.',
      ),
    ).toBeOnTheScreen();
    for (const text of ['PKR 1,050', '1,250', '−200', `${formatWeekday(getDate(0))}, 11 am–1 pm`]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
  });

  test('a double tap approves once and does not verify the device', async () => {
    const answer = jest.spyOn(offersApi, 'answerRevisedOffer');
    await openRevised();
    const button = screen.getByRole('button', { name: 'Approve PKR 1,050' });
    await act(async () => {
      button.props.onClick?.();
      button.props.onClick?.();
    });
    expect(await findHeading('Revised offer approved')).toBeOnTheScreen();
    expect(
      screen.getByText('PKR 1,050 will be sent by bank transfer to the account ending 3316.'),
    ).toBeOnTheScreen();
    expect(answer).toHaveBeenCalledTimes(1);
    expect(getSaved()?.status).toBe('pickupScheduled');
    expect(screen.queryByText('Review the offer again')).toBeNull();
    await press('Back to home');
    expect(screen).toHavePathname('/home');
    expect(router.canGoBack()).toBe(false);
    expect(await screen.findByText('Revised offer approved')).toBeOnTheScreen();
  });

  test('declining asks first, and the device stays with the user', async () => {
    await openRevised();
    await press('Decline and keep device');
    expect(await findHeading('Decline the revised offer?')).toBeOnTheScreen();
    await press('Go back');
    expect(getSaved()?.status).toBe('pickupScheduled');
    await press('Decline and keep device');
    await fireEvent.press(screen.getByRole('radio', { name: 'I will repair it' }));
    await press('Decline offer');
    expect(await findHeading('Offer declined')).toBeOnTheScreen();
    expect(screen.getByText(/^Your phone stays with you\./)).toBeOnTheScreen();
    expect(getSaved()).toMatchObject({
      status: 'declined',
      declined: { offer: 'revised', reason: 'I will repair it' },
    });
  });

  test('an answer given elsewhere wins', async () => {
    await openRevised();
    await act(async () => {
      const answer = offersApi.answerRevisedOffer(id, 'mock-revised-20418', {
        decision: 'declined',
      });
      await jest.advanceTimersByTimeAsync(10);
      await answer;
    });
    await press('Approve PKR 1,050');
    expect(await findHeading('Offer declined')).toBeOnTheScreen();
    expect(getSaved()?.revisedOffer?.decision).toBe('declined');
  });

  test('a price that does not add up is never shown', async () => {
    await openHome();
    await screen.findByText('Revised offer: PKR 1,050');
    setNextUpdate('wrongPrice');
    await press(/^Revised offer: /);
    expect(await findHeading('We cannot show this offer')).toBeOnTheScreen();
    expect(screen.queryByText(/PKR/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Approve|Decline/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Call agent' })).toBeOnTheScreen();
  });

  test('a lost connection keeps the offer open', async () => {
    await openRevised();
    setNextUpdate('noConnection');
    await press('Approve PKR 1,050');
    expect(await screen.findByText(/^We could not connect/)).toBeOnTheScreen();
    await press('Approve PKR 1,050');
    expect(await findHeading('Revised offer approved')).toBeOnTheScreen();
  });

  test('Back to home also works from the Submissions tab', async () => {
    await openHome();
    await fireEvent.press(screen.getByRole('tab', { name: 'Submissions' }));
    await fireEvent.press(await screen.findByRole('button', { name: /Approval needed/ }));
    await findHeading('Agent found a cracked back');
    await press('Approve PKR 1,050');
    await findHeading('Revised offer approved');
    await press('Back to home');
    await waitFor(() => expect(screen).toHavePathname('/home'));
    expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();
    expect(router.canGoBack()).toBe(false);
  });
});

describe('Notifications', () => {
  test('groups by day, and opening one marks it as read', async () => {
    await openNotifications();
    for (const name of ['Today', formatWeekday(getDate(-3)), formatWeekday(getDate(-25))]) {
      expect(screen.getByRole('header', { name })).toBeOnTheScreen();
    }
    expect(screen.getAllByTestId('unread-mark')).toHaveLength(1);
    await press(/^Unread\. Revised offer: PKR 1,050/);
    await findHeading('Agent found a cracked back');
    await press('Back');
    expect(await findHeading('Notifications')).toBeOnTheScreen();
    expect(screen.queryByTestId('unread-mark')).toBeNull();
    expect(screen.queryByText('Mark all as read')).toBeNull();
    await press('Back');
    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeOnTheScreen();
  });

  test('the newest day is Today when the server says so', async () => {
    const real = notificationsApi.getNotifications;
    jest.spyOn(notificationsApi, 'getNotifications').mockImplementation(async () => {
      const result = await real();
      return result.ok
        ? { ok: true, data: { ...result.data, today: getDate(-3) } }
        : result;
    });
    await openNotifications();
    expect(screen.getByRole('header', { name: 'Today' })).toBeOnTheScreen();
    expect(screen.queryByText(formatWeekday(getDate(-3)))).toBeNull();
    expect(screen.getByRole('header', { name: formatWeekday(getDate(0)) })).toBeOnTheScreen();
  });

  test('mark all as read clears the marks and the bell', async () => {
    await openNotifications();
    setNextUpdate('noConnection');
    await press('Mark all as read');
    expect(await screen.findByText(/^We could not connect/)).toBeOnTheScreen();
    expect(screen.getAllByTestId('unread-mark')).toHaveLength(1);
    await press('Mark all as read');
    await waitFor(() => expect(screen.queryByTestId('unread-mark')).toBeNull());
    await press('Back');
    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeOnTheScreen();
  });

  test('one about something that changed opens its current state', async () => {
    await offersApiDecline();
    await openNotifications();
    await press(/Revised offer: PKR 1,050/);
    expect(await findHeading('Submission details')).toBeOnTheScreen();
    expect(await screen.findByText('Revised offer declined')).toBeOnTheScreen();
  });

  test('an older one opens the paid details', async () => {
    await openNotifications();
    await press(/^PKR 9,400 sent/);
    expect(await screen.findByText('EVT-771204')).toBeOnTheScreen();
  });

  test('nothing yet', async () => {
    await openNotifications('empty');
    expect(screen.getByText('No notifications yet')).toBeOnTheScreen();
    expect(screen.queryByText('Mark all as read')).toBeNull();
  });
});

async function offersApiDecline() {
  // Rendering turns fake timers on again.
  jest.useRealTimers();
  await tokenStore.save('mock-session:mock-consumer');
  await notificationsApi.getNotifications();
  await offersApi.answerRevisedOffer(id, 'mock-revised-20418', { decision: 'declined' });
}
