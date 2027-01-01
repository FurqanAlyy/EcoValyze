import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';

import { resetMockAccounts } from '@/api/mock/accounts';
import { resetMockAssessments } from '@/api/mock/assessments';
import { findSubmissionsOf, resetMockSubmissions } from '@/api/mock/submissions';
import * as notificationsApi from '@/api/notifications';
import * as submissionsApi from '@/api/submissions';
import { tokenStore } from '@/auth/tokenStore';
import type { RevisedOffer, Submission } from '@/types/submission';
import { formatDay } from '@/utils/pakistanTime';

const noConnection = 'We could not connect. Check your internet and try again.';
const galaxyCard = /Samsung Galaxy A12/;

async function openHome(account: string) {
  await tokenStore.save(`mock-session:mock-${account}`);
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Value a device' });
}
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const pressTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const findHeading = (name: string | RegExp) => screen.findByRole('header', { name });
const getTabs = () =>
  screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel as string);
const goBack = () => act(() => router.back());

function mockSubmissions(submissions: Submission[]) {
  jest.spyOn(submissionsApi, 'getSubmissions').mockResolvedValue({
    ok: true,
    data: submissions.map((submission) => ({ ...submission, offerExpired: false })),
  });
}

beforeEach(async () => {
  resetMockAccounts();
  resetMockSubmissions();
  resetMockAssessments();
  await tokenStore.clear();
});
afterEach(() => jest.restoreAllMocks());

describe('Home states', () => {
  test('a revised offer waits for the customer', async () => {
    await openHome('consumer');
    expect(await findHeading(/^Good (morning|afternoon|evening), Ayesha$/)).toBeOnTheScreen();
    expect(await screen.findByText('Revised offer: PKR 1,050')).toBeOnTheScreen();
    expect(screen.getByText('Your approval is needed')).toBeOnTheScreen();
    const card = within(screen.getByRole('button', { name: galaxyCard }));
    expect(card.getByText('PKR 1,250')).toBeOnTheScreen();
    expect(card.getByText('Device verified')).toBeOnTheScreen();
    expect(card.getByText('Waiting for your decision')).toBeOnTheScreen();
    expect(screen.queryByText('See all')).toBeNull();
    expect(screen.getByRole('button', { name: 'Notifications, 1 unread' })).toBeOnTheScreen();

    expect(screen.getByText('HP Pavilion 15')).toBeOnTheScreen();
    expect(screen.getByText('Infinix Hot 10')).toBeOnTheScreen();
    expect(screen.getByText('Lenovo Tab M8')).toBeOnTheScreen();
    const declined = findSubmissionsOf('mock-consumer', new Date()).find(
      ({ status }) => status === 'declined',
    )?.declined;
    expect(
      screen.getByText(`Offer declined on ${formatDay(declined?.at ?? '')}`),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Samsung Galaxy Tab A7')).toBeNull();
  });

  test('no submissions', async () => {
    await openHome('empty');
    expect(await findHeading('No submissions yet')).toBeOnTheScreen();
    expect(
      screen.getByText('Value a device and it will appear here with its offer and pickup status.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText('Active submission')).toBeNull();
    expect(screen.queryByTestId('unread-dot')).toBeNull();
  });

  test('past submissions only', async () => {
    await openHome('past');
    expect(await findHeading('Recent submissions')).toBeOnTheScreen();
    expect(screen.queryByText('Active submission')).toBeNull();
  });

  test('several active: an older one that needs action comes first', async () => {
    await openHome('several');
    expect(await screen.findByText('Offer ready')).toBeOnTheScreen();
    expect(screen.getByText('Infinix Hot 10')).toBeOnTheScreen();
    expect(screen.queryByText('Lenovo Tab M8')).toBeNull();
    await press('See all submissions');
    expect(await findHeading('My submissions')).toBeOnTheScreen();
    expect(screen).toHavePathname('/submissions');
  });

  test('several active: the newest comes first when an older offer has expired', async () => {
    await openHome('newest');
    expect(await screen.findByText('Samsung Galaxy Tab A7')).toBeOnTheScreen();
    expect(screen.getByText('Under review')).toBeOnTheScreen();
    expect(screen.queryByText(/^Offer/)).toBeNull();
  });

  test('an approved revised offer shows the revised price and no alert', async () => {
    const [galaxy] = findSubmissionsOf('mock-consumer', new Date());
    const revisedOffer = galaxy.revisedOffer as RevisedOffer;
    mockSubmissions([{ ...galaxy, revisedOffer: { ...revisedOffer, decision: 'approved' } }]);
    await openHome('consumer');
    expect(await screen.findByText('Revised offer approved')).toBeOnTheScreen();
    expect(screen.getByText('PKR 1,050')).toBeOnTheScreen();
    expect(screen.queryByText('PKR 1,250')).toBeNull();
    expect(screen.queryByText('Your approval is needed')).toBeNull();
  });

  test('a declined revised offer moves to recent submissions', async () => {
    const [galaxy] = findSubmissionsOf('mock-consumer', new Date());
    const revisedOffer = galaxy.revisedOffer as RevisedOffer;
    mockSubmissions([
      {
        ...galaxy,
        status: 'declined',
        revisedOffer: { ...revisedOffer, decision: 'declined' },
        declined: { at: '2027-01-02T11:50:00+05:00', offer: 'revised' },
      },
    ]);
    await openHome('consumer');
    expect(await screen.findByText('Offer declined on 2 Jan')).toBeOnTheScreen();
    expect(screen.queryByText('Active submission')).toBeNull();
    expect(screen.queryByText('Your approval is needed')).toBeNull();
  });
});

describe('a wrong phone clock', () => {
  const day = 24 * 60 * 60 * 1000;

  /** The server answers at the real time. Then the phone's clock is moved by some days. */
  async function openWithWrongClock(account: string, reference: string, days: number) {
    // Rendering turns fake timers on again.
    jest.useRealTimers();
    await tokenStore.save(`mock-session:mock-${account}`);
    const result = await submissionsApi.getSubmissions();
    if (!result.ok) throw new Error(result.error);
    const data = result.data.filter((submission) => submission.reference === reference);
    expect(data).toHaveLength(1);
    jest.spyOn(submissionsApi, 'getSubmissions').mockResolvedValue({ ok: true, data });
    const realNow = Date.now();
    await renderRouter('./app', { initialUrl: '/' });
    jest.setSystemTime(realNow + days * day);
    await screen.findByText('Infinix Hot 10');
    await pressTab('Impact');
    await pressTab('Home');
    await screen.findByText('Infinix Hot 10');
    expect(Math.round((Date.now() - realNow) / day)).toBe(days);
  }

  test('an open offer stays ready when the phone is 10 days ahead', async () => {
    await openWithWrongClock('several', 'EV-20421', 10);
    expect(screen.getByText('Offer ready')).toBeOnTheScreen();
    expect(screen.queryByText('Offer expired')).toBeNull();
  });

  test('an expired offer stays expired when the phone is 10 days behind', async () => {
    await openWithWrongClock('newest', 'EV-20417', -10);
    expect(screen.getByText('Offer expired')).toBeOnTheScreen();
    expect(screen.queryByText('Offer ready')).toBeNull();
  });
});

describe('loading and errors', () => {
  test('shows loading first', async () => {
    jest.spyOn(submissionsApi, 'getSubmissions').mockReturnValue(new Promise(() => {}));
    await openHome('consumer');
    expect(screen.getByLabelText('Loading your submissions')).toBeOnTheScreen();
    expect(screen.queryByText('No submissions yet')).toBeNull();
  });

  test('a failed first load offers Try again, which then works', async () => {
    await tokenStore.save('mock-session:mock-homeerror');
    await renderRouter('./app', { initialUrl: '/' });
    expect(await findHeading('We could not connect')).toBeOnTheScreen();
    await press('Try again');
    expect(await screen.findByText('Samsung Galaxy Tab A7')).toBeOnTheScreen();
  });

  test('pull to refresh loads again, and a failure keeps the list', async () => {
    await openHome('consumer');
    await screen.findByText('Samsung Galaxy A12');
    const request = jest
      .spyOn(submissionsApi, 'getSubmissions')
      .mockResolvedValueOnce({ ok: false, error: 'network' });
    const pull = () =>
      act(() => {
        screen.getByTestId('home-scroll').props.refreshControl.props.onRefresh();
      });
    await pull();
    expect(await screen.findByText(noConnection)).toBeOnTheScreen();
    expect(request).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Samsung Galaxy A12')).toBeOnTheScreen();
    await pull();
    await waitFor(() => expect(screen.queryByText(noConnection)).toBeNull());
    expect(request).toHaveBeenCalledTimes(2);
  });

  test('a failed bell does not hide the list', async () => {
    jest
      .spyOn(notificationsApi, 'getUnreadCount')
      .mockResolvedValue({ ok: false, error: 'network' });
    await openHome('consumer');
    expect(await screen.findByText('Samsung Galaxy A12')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeOnTheScreen();
  });

  test('a session that ended logs the user out', async () => {
    jest
      .spyOn(submissionsApi, 'getSubmissions')
      .mockResolvedValue({ ok: false, error: 'invalidSession' });
    await tokenStore.save('mock-session:mock-consumer');
    await renderRouter('./app', { initialUrl: '/' });
    expect(await findHeading('EcoValyze')).toBeOnTheScreen();
    expect(await tokenStore.read()).toBeNull();
  });
});

describe('tabs', () => {
  test('a consumer has Home, Submissions, Impact and Profile', async () => {
    await openHome('consumer');
    expect(getTabs()).toEqual(['Home', 'Submissions', 'Impact', 'Profile']);
    expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();
  });

  test('an agent has Pickups, Route and Profile', async () => {
    await tokenStore.save('mock-session:mock-agent');
    await renderRouter('./app', { initialUrl: '/' });
    await findHeading('Today’s pickups');
    expect(getTabs()).toEqual(['Pickups', 'Route', 'Profile']);
    await pressTab('Route');
    expect(screen).toHavePathname('/agent/route');
    await pressTab('Profile');
    expect(screen.getByRole('button', { name: 'Log out' })).toBeOnTheScreen();
    await goBack();
    expect(screen).toHavePathname('/agent/pickups');
    expect(router.canGoBack()).toBe(false);
  });

  test('back goes from any tab to Home, then leaves the app', async () => {
    await openHome('consumer');
    await pressTab('Impact');
    await pressTab('Profile');
    await goBack();
    expect(screen).toHavePathname('/home');
    expect(router.canGoBack()).toBe(false);
  });

  test('returning to Home refreshes it', async () => {
    const request = jest.spyOn(submissionsApi, 'getSubmissions');
    await openHome('consumer');
    await screen.findByText('Samsung Galaxy A12');
    await pressTab('Impact');
    expect(request).toHaveBeenCalledTimes(1);
    await pressTab('Home');
    expect(request).toHaveBeenCalledTimes(2);
  });
});

describe('where Home leads', () => {
  const id = 'mock-submission-20418';

  test.each([
    ['the alert', /^Revised offer: /, `/submissions/${id}/revised-offer`, 'Submissions'],
    ['the active submission', galaxyCard, `/submissions/${id}/revised-offer`, 'Submissions'],
    ['a recent one', /HP Pavilion 15/, '/submissions/mock-submission-20377', 'Submissions'],
    ['the bell', /^Notifications/, '/notifications', 'Home'],
  ])('%s opens its screen, and back returns to Home', async (_name, button, path, tab) => {
    await openHome('consumer');
    await screen.findByText('Samsung Galaxy A12');
    await press(button);
    expect(screen).toHavePathname(path);
    expect(screen.getByRole('tab', { name: tab })).toBeSelected();
    await press('Back');
    expect(screen).toHavePathname('/home');
  });

  test('an offer that waits for an answer opens the offer', async () => {
    await openHome('several');
    await screen.findByText('Infinix Hot 10');
    await press(/Infinix Hot 10/);
    expect(screen).toHavePathname('/offer/mock-submission-20421');
  });

  test('from a submission, the tabs open the list and then Home', async () => {
    await openHome('consumer');
    await screen.findByText('Samsung Galaxy A12');
    await press(/HP Pavilion 15/);
    await pressTab('Submissions');
    expect(screen).toHavePathname('/submissions');
    // Home goes back to its first screen when the change of tab has finished.
    await act(() => jest.advanceTimersByTime(100));
    await pressTab('Home');
    expect(screen).toHavePathname('/home');
  });

  test('Value a device opens above the tabs', async () => {
    await openHome('consumer');
    await press('Value a device');
    expect(await findHeading('What are you selling?')).toBeOnTheScreen();
    expect(screen).toHavePathname('/sell');
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    await press('Back');
    expect(screen).toHavePathname('/home');
  });
});
