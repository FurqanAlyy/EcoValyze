import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { AppState, Linking } from 'react-native';

import { clearVisitDrafts } from '@/agent/visitDraft';
import { resetMockAccounts } from '@/api/mock/accounts';
import { setNextAgent, setNextReply, setNextReview, setNextWait } from '@/api/mock/options';
import { findSubmission, resetMockSubmissions } from '@/api/mock/submissions';
import { findRecords } from '@/api/mock/visitRecords';
import * as verificationApi from '@/api/verification';
import { tokenStore } from '@/auth/tokenStore';
import * as photos from '@/sell/photos';

jest.mock('@/sell/photos');

const nadia = 'mock-submission-20503';
const galaxy = 'mock-submission-20418';
const names = ['Model', 'Powers on', 'Screen', 'Frame', 'Back cover', 'Battery', 'Charging port', 'Speakers'];

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const choose = (name: string) => fireEvent.press(screen.getByRole('radio', { name }));
const pressTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
const findHeading = (name: string) => screen.findByRole('header', { name });
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const read = () => findSubmission('mock-visit-3', nadia, new Date());

async function openPickups(account = 'agent') {
  await tokenStore.save(`mock-session:mock-${account}`);
  await renderRouter('./app', { initialUrl: '/' });
  await findHeading('Today’s pickups');
  await screen.findByText(/ collected$/);
}
async function startVisit() {
  await openPickups();
  await press('Open next pickup');
  await fireEvent.press(await screen.findByRole('button', { name: 'Start verification' }));
  await findHeading('Verify device');
}
async function answerAll(differs: Record<string, string> = {}) {
  for (const name of names) {
    if (differs[name]) {
      await choose(`${name}: Differs`);
      await choose(differs[name]);
    } else await choose(`${name}: Match`);
  }
}
async function addPhoto() {
  await press('Add photo');
  await screen.findByRole('button', { name: 'Agent photo 1' });
}
async function openRevise(differs: Record<string, string> = { 'Back cover': 'Cracked' }) {
  await startVisit();
  await answerAll(differs);
  await addPhoto();
  await press('Revise offer');
  await findHeading('Revised offer');
}
async function sendOffer() {
  await openRevise();
  await type('Reason, shown to the customer', 'The back is cracked near the camera.');
  await press('Send revised offer');
  await findHeading('Waiting for Nadia');
}
async function confirmBoth() {
  await fireEvent(screen.getByRole('switch', { name: 'Signed out of their accounts' }), 'valueChange', true);
  await fireEvent(screen.getByRole('switch', { name: 'Any SIM or memory card removed' }), 'valueChange', true);
}
/** Closes the agent's app and opens the customer's details. */
async function openAsCustomer() {
  await screen.unmount();
  await tokenStore.save('mock-session:mock-visit-3');
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Value a device' });
  await act(() =>
    router.push({
      pathname: '/(consumer)/(tabs)/(submissions)/submissions/[id]',
      params: { id: nadia },
    }),
  );
  await findHeading('Submission details');
  await screen.findByText('Reference EV-20503');
}

beforeEach(() => {
  // It is already a mock in tests, so its calls are kept between them.
  jest.mocked(AppState.addEventListener).mockClear();
  resetMockAccounts();
  resetMockSubmissions();
  clearVisitDrafts();
  setNextAgent('works');
  setNextReply('waits');
  setNextReview('waits');
  setNextWait('full');
  jest.mocked(photos.takePhoto).mockReset().mockResolvedValue({ status: 'ready', uri: 'file:///new.jpg' });
  jest.mocked(photos.choosePhoto).mockReset();
  jest.mocked(photos.recoverPhoto).mockReset().mockResolvedValue({ status: 'cancelled' });
});
afterEach(() => jest.restoreAllMocks());

describe('the checklist', () => {
  test('nothing is pre-selected, and it is locked until complete', async () => {
    await startVisit();
    expect(screen.getByText('0 of 8 checked')).toBeOnTheScreen();
    expect(screen.getByText('8 items and 1 photo left')).toBeOnTheScreen();
    for (const name of names) {
      expect(screen.getByRole('radio', { name: `${name}: Match` })).not.toBeChecked();
      expect(screen.getByRole('radio', { name: `${name}: Differs` })).not.toBeChecked();
    }
    expect(screen.getByRole('button', { name: 'Confirm handover' })).toBeDisabled();
    await answerAll();
    expect(screen.getByText('1 photo left')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Confirm handover' })).toBeDisabled();
    await addPhoto();
    expect(screen.getByRole('button', { name: 'Confirm handover' })).toBeEnabled();
    expect(photos.choosePhoto).not.toHaveBeenCalled();
  });

  test('Differs counts only after the actual condition is chosen', async () => {
    await startVisit();
    await choose('Battery: Differs');
    await press('Close condition list');
    expect(screen.getByText('0 of 8 checked')).toBeOnTheScreen();
    await choose('Battery: Differs');
    await choose('Does not hold charge');
    expect(screen.getByText('Actual: Does not hold charge')).toBeOnTheScreen();
    expect(screen.getByText('1 of 8 checked')).toBeOnTheScreen();
  });

  test('answers, photos and notes are still there after going back and after a restart', async () => {
    await startVisit();
    await choose('Model: Match');
    await addPhoto();
    await type('Notes (optional)', 'Gate is locked');
    await press('Back');
    await press('Continue verification');
    await findHeading('Verify device');
    expect(screen.getByText('1 of 8 checked')).toBeOnTheScreen();
    await screen.unmount();
    await openPickups();
    await press('Open next pickup');
    await fireEvent.press(await screen.findByRole('button', { name: 'Continue verification' }));
    await findHeading('Verify device');
    expect(screen.getByRole('radio', { name: 'Model: Match' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Agent photo 1' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Notes (optional)').props.value).toBe('Gate is locked');
  });

  test('a photo taken while Android closed the app is added', async () => {
    jest.mocked(photos.recoverPhoto).mockResolvedValueOnce({ status: 'ready', uri: 'file:///old.jpg' });
    await startVisit();
    expect(await screen.findByRole('button', { name: 'Agent photo 1' })).toBeOnTheScreen();
  });

  test('a photo can be removed, and without the camera the settings open', async () => {
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await startVisit();
    await addPhoto();
    await press('Agent photo 1');
    await press('Remove photo');
    expect(screen.queryByRole('button', { name: 'Agent photo 1' })).toBeNull();
    jest.mocked(photos.takePhoto).mockResolvedValueOnce({ status: 'denied' });
    await press('Add photo');
    await fireEvent.press(await screen.findByRole('button', { name: 'Open settings' }));
    expect(open).toHaveBeenCalled();
  });
});

describe('everything matches', () => {
  async function openHandover() {
    await startVisit();
    await answerAll();
    await addPhoto();
    await press('Confirm handover');
    await findHeading('Before you take the device');
  }

  test('needs both confirmations, and a double tap hands over once', async () => {
    const confirm = jest.spyOn(verificationApi, 'confirmHandover');
    await openHandover();
    expect(screen.getByRole('button', { name: 'Take the device' })).toBeDisabled();
    await fireEvent(screen.getByRole('switch', { name: 'Signed out of their accounts' }), 'valueChange', true);
    expect(screen.getByRole('button', { name: 'Take the device' })).toBeDisabled();
    await confirmBoth();
    const button = screen.getByRole('button', { name: 'Take the device' });
    await act(async () => {
      button.props.onClick?.();
      button.props.onClick?.();
    });
    await findHeading('Handover confirmed');
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByText('PKR 1,250 will be sent to Nadia Rehman by bank transfer.')).toBeOnTheScreen();
    expect(screen.queryByText(/was sent/)).toBeNull();
    expect(screen.getByText('Next pickup, 4 of 6')).toBeOnTheScreen();
    await press('Back to pickups');
    expect(await screen.findByText('3 of 6 collected')).toBeOnTheScreen();
    await pressTab('Profile');
    expect(await screen.findByText('PKR 6,900')).toBeOnTheScreen();
    await openAsCustomer();
    expect(screen.getByLabelText(/^Device verified, done, .*PKR 1,250$/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Paid, current step/)).toBeOnTheScreen();
  });

  test('a failed handover can be tried again', async () => {
    await openHandover();
    await confirmBoth();
    setNextAgent('noConnection');
    await press('Take the device');
    expect(await screen.findByText(/^We could not connect/)).toBeOnTheScreen();
    expect(read()?.status).toBe('pickupScheduled');
    await press('Take the device');
    expect(await findHeading('Handover confirmed')).toBeOnTheScreen();
  });
});

describe('the revised offer', () => {
  test('shows a price that the agent cannot change, and needs a reason', async () => {
    const send = jest.spyOn(verificationApi, 'sendRevisedOffer');
    await openRevise();
    for (const text of ['1,250', '−200', 'PKR 1,050', 'No damage', 'Cracked']) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    expect(screen.queryAllByLabelText(/price|offer|amount/i).filter(({ props }) => props.onChangeText)).toEqual([]);
    await press('Send revised offer');
    expect(screen.getByText('Write a reason before sending.')).toBeOnTheScreen();
    expect(send).not.toHaveBeenCalled();
    await type('Reason, shown to the customer', 'Cracked.');
    expect(screen.queryByText('Write a reason before sending.')).toBeNull();
    await press('Send revised offer');
    await findHeading('Waiting for Nadia');
    expect(JSON.stringify(send.mock.calls[0])).not.toMatch(/1050|1250|amount|price/i);
  });

  test('waiting has no handover, and the button says when there is no reply', async () => {
    await sendOffer();
    expect(screen.queryByRole('button', { name: /handover|Take the device/ })).toBeNull();
    expect(screen.getByText('Do not take the device yet')).toBeOnTheScreen();
    await press('Check for a reply');
    expect(await screen.findByText('Nadia has not answered yet.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /handover|Take the device/ })).toBeNull();
    await openAsCustomer();
    expect(screen.getByText('Waiting for your decision')).toBeOnTheScreen();
  });

  test('approved: the handover is at the approved price', async () => {
    await sendOffer();
    setNextReply('approves');
    await press('Check for a reply');
    await findHeading('Nadia approved');
    expect(screen.getByText('PKR 1,050')).toBeOnTheScreen();
    expect(read()?.status).toBe('pickupScheduled');
    await press('Confirm handover');
    await confirmBoth();
    await press('Take the device');
    await findHeading('Handover confirmed');
    expect(screen.getByText('PKR 1,050 will be sent to Nadia Rehman by bank transfer.')).toBeOnTheScreen();
    expect(findRecords(nadia)).toHaveLength(1);
    await openAsCustomer();
    expect(screen.getByLabelText(/^Paid, current step/)).toBeOnTheScreen();
  });

  test('declined: return the device, then close the pickup', async () => {
    await sendOffer();
    setNextReply('declines');
    await press('Check for a reply');
    await findHeading('Return the device');
    await press('Back');
    await fireEvent.press(await screen.findByRole('button', { name: /Return the device/ }));
    await findHeading('Return the device');
    await press('Close pickup');
    await findHeading('Pickup closed');
    await press('Back to pickups');
    expect(await screen.findByText('2 of 5 collected')).toBeOnTheScreen();
    expect(screen.getByText('Declined by customer')).toBeOnTheScreen();
    await openAsCustomer();
    expect(screen.getByText('Revised offer declined')).toBeOnTheScreen();
  });

  test('the customer sees two differences and both amounts', async () => {
    await openRevise({ 'Back cover': 'Cracked', Battery: 'Does not hold charge' });
    await type('Reason, shown to the customer', 'Two things.');
    await press('Send revised offer');
    await findHeading('Waiting for Nadia');
    await openAsCustomer();
    await act(() => router.push({ pathname: '/(consumer)/(tabs)/(submissions)/submissions/[id]/revised-offer', params: { id: nadia } }));
    await findHeading('Agent found a cracked back and a battery fault');
    for (const text of ['−200', '−120', 'PKR 930']) expect(screen.getByText(text)).toBeOnTheScreen();
  });
});

test('a different model: no price, a note and a photo, then the visit closes', async () => {
  await startVisit();
  await choose('Model: Differs');
  await choose('Different model');
  await addPhoto();
  await press('Continue without a price');
  await findHeading('Different model');
  expect(screen.queryByText(/PKR/)).toBeNull();
  await press('Close visit');
  expect(screen.getByText('Write what you found before closing.')).toBeOnTheScreen();
  await type('What you found, for the office', 'It is a Galaxy A13.');
  await press('Close visit');
  await findHeading('Visit closed');
  await press('Back to pickups');
  expect(await screen.findByText('Closed, no price')).toBeOnTheScreen();
  expect(screen.getByText('2 of 5 collected')).toBeOnTheScreen();
  await openAsCustomer();
  expect(screen.getByRole('header', { name: 'Offer and pickup cancelled' })).toBeOnTheScreen();
  expect(screen.getByText('A person is checking what the agent found')).toBeOnTheScreen();
  expect(screen.queryByText(/It is a Galaxy A13/)).toBeNull();
});

describe('no reply', () => {
  const findLeave = () => screen.queryByRole('button', { name: 'Leave without a reply' });
  const wait = (time: number) => act(async () => void (await jest.advanceTimersByTimeAsync(time)));

  async function leave() {
    await sendOffer();
    setNextWait('skip');
    await press('Check for a reply');
    await fireEvent.press(await screen.findByRole('button', { name: 'Leave without a reply' }));
    await findHeading('Leave without a reply?');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Leave without a reply' }).slice(-1)[0]);
    await findHeading('Visit closed');
  }

  test('the button appears by itself after 15 minutes', async () => {
    await sendOffer();
    await wait(14 * 60_000);
    expect(findLeave()).toBeNull();
    await wait(70_000);
    expect(findLeave()).toBeOnTheScreen();
  });

  test('needs a confirmation, and can be kept waiting', async () => {
    const send = jest.spyOn(verificationApi, 'leaveWithoutReply');
    await sendOffer();
    setNextWait('skip');
    await press('Check for a reply');
    await fireEvent.press(await screen.findByRole('button', { name: 'Leave without a reply' }));
    expect(await screen.findByText(/PKR 1,050 stays open to them for 48 hours/)).toBeOnTheScreen();
    await press('Keep waiting');
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByRole('header', { name: 'Waiting for Nadia' })).toBeOnTheScreen();
  });

  test('the customer approves later and books a new pickup at that price', async () => {
    await leave();
    expect(screen.queryByRole('button', { name: /handover|Take the device/ })).toBeNull();
    await press('Back to pickups');
    expect(await screen.findByText('Left without a reply')).toBeOnTheScreen();
    expect(screen.getByText('2 of 5 collected')).toBeOnTheScreen();
    await screen.unmount();
    await tokenStore.save('mock-session:mock-visit-3');
    await renderRouter('./app', { initialUrl: '/' });
    await fireEvent.press(await screen.findByRole('button', { name: /^Revised offer: PKR 1,050/ }));
    expect(await screen.findByText(/^Open until /)).toBeOnTheScreen();
    await press('Approve PKR 1,050');
    await findHeading('Revised offer approved');
    await press('Choose a pickup time');
    await findHeading('Schedule pickup');
    expect(screen.getByText(/^You approved the revised offer/)).toBeOnTheScreen();
    expect(screen.getByText('PKR 1,050')).toBeOnTheScreen();
    expect(screen.getByLabelText('Address').props.value).toBe('House 42, Block G');
  });

  test('declining later says that the device stays', async () => {
    await leave();
    await openAsCustomer();
    await press(/^Revised offer: PKR 1,050/);
    await fireEvent.press(await screen.findByRole('button', { name: 'Decline and keep device' }));
    expect(screen.getByText(/^Your phone stays with you/)).toBeOnTheScreen();
    await press('Decline offer');
    expect(await findHeading('Offer declined')).toBeOnTheScreen();
    expect(screen.queryByText(/hand it back/)).toBeNull();
  });
});

describe('customer not available', () => {
  const today = new Date().toISOString().slice(0, 10);
  const setHour = (time: string) => jest.setSystemTime(new Date(`${today}T${time}:00+05:00`));
  async function openDetails() {
    await openPickups();
    await press('Open next pickup');
    await screen.findByRole('button', { name: 'Start verification' });
  }

  test('is hidden before the time window', async () => {
    setHour('10:55');
    await openDetails();
    expect(screen.queryByRole('button', { name: 'Customer not available' })).toBeNull();
  });

  test('is hidden after verification started', async () => {
    setHour('11:05');
    await startVisit();
    await press('Back');
    await screen.findByRole('button', { name: 'Continue verification' });
    expect(screen.queryByRole('button', { name: 'Customer not available' })).toBeNull();
  });

  test('closes the visit after a confirmation, and the customer chooses a new time', async () => {
    const send = jest.spyOn(verificationApi, 'reportNotAvailable');
    setHour('11:05');
    await openDetails();
    await press('Customer not available');
    expect(screen.getByText(/The accepted offer of PKR 1,250 stays/)).toBeOnTheScreen();
    await press('Go back');
    expect(send).not.toHaveBeenCalled();
    await press('Customer not available');
    setNextAgent('noConnection');
    await press('Close visit');
    expect(await screen.findByText(/^We could not connect/)).toBeOnTheScreen();
    await press('Close visit');
    await findHeading('Visit closed');
    await press('Back to pickups');
    expect(await screen.findByText('Customer not available')).toBeOnTheScreen();
    expect(screen.getByText('2 of 5 collected')).toBeOnTheScreen();
    await screen.unmount();
    await tokenStore.save('mock-session:mock-visit-3');
    await renderRouter('./app', { initialUrl: '/' });
    await fireEvent.press(await screen.findByRole('button', { name: /choose a new pickup time/ }));
    await findHeading('Schedule pickup');
    expect(screen.getByText(/^The agent could not reach you/)).toBeOnTheScreen();
    expect(screen.getByText('PKR 1,250')).toBeOnTheScreen();
  });
});

describe('Kamran’s Galaxy A12', () => {
  async function openWaiting() {
    await openPickups('agent-2');
    await press(/Waiting for customer/);
    await findHeading('Waiting for Ayesha');
  }

  test('opens straight on the waiting screen', async () => {
    await openWaiting();
    expect(screen.getByText('PKR 1,050')).toBeOnTheScreen();
    expect(screen.getByText('Agreed offer was PKR 1,250')).toBeOnTheScreen();
    await press('Back');
    expect(await findHeading('Today’s pickups')).toBeOnTheScreen();
  });

  test('checks regularly, pauses in the background and checks again on return', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    const check = jest.spyOn(verificationApi, 'checkForReply');
    const wait = (time: number) => act(async () => void (await jest.advanceTimersByTimeAsync(time)));
    const setState = (state: 'background' | 'active') =>
      act(async () => {
        for (const [event, listener] of listen.mock.calls) if (event === 'change') listener(state);
      });
    await openWaiting();
    const start = check.mock.calls.length;
    await wait(5_100);
    await wait(5_100);
    expect(check.mock.calls.length).toBeGreaterThanOrEqual(start + 2);
    await setState('background');
    await wait(100);
    const paused = check.mock.calls.length;
    await wait(30_000);
    expect(check).toHaveBeenCalledTimes(paused);
    setNextReply('approves');
    await setState('active');
    await wait(100);
    expect(check).toHaveBeenCalledTimes(paused + 1);
    expect(await findHeading('Ayesha approved')).toBeOnTheScreen();
    expect(findSubmission('mock-consumer', galaxy, new Date())?.status).toBe('pickupScheduled');
  });

  test('a failed check says so and keeps trying', async () => {
    await openWaiting();
    setNextAgent('noConnection');
    await press('Check for a reply');
    expect(await screen.findByText(/^We could not check for a reply/)).toBeOnTheScreen();
    await press('Check for a reply');
    await waitFor(() => expect(screen.queryByText(/^We could not check for a reply/)).toBeNull());
  });
});
