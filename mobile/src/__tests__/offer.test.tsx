import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import * as assessmentsApi from '@/api/assessments';
import { resetMockAccounts } from '@/api/mock/accounts';
import { resetMockAssessments } from '@/api/mock/assessments';
import { resetMockOffers } from '@/api/mock/offers';
import { setNextAssessment, setNextOffer, setNextPickup } from '@/api/mock/options';
import { addSubmission, findSubmissionsOf, resetMockSubmissions } from '@/api/mock/submissions';
import * as offersApi from '@/api/offers';
import { tokenStore } from '@/auth/tokenStore';
import type { DeviceCategory } from '@/types/submission';

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const findHeading = (name: string) => screen.findByRole('header', { name });
const goBack = () => act(() => router.back());
const pass = (seconds: number) => act(() => jest.advanceTimersByTimeAsync(seconds * 1000));
const getCreated = () => findSubmissionsOf('mock-empty', new Date())[0];

/** A device with a finished check, opened from Home. */
async function openResult(category: DeviceCategory = 'smartphone') {
  addSubmission(
    'mock-empty',
    {
      draftId: 'draft',
      device: { category, storage: 'notSure', powersOn: 'yes' },
      photos: [{ type: 'front', image: { uri: 'file:///front.jpg' } }],
      noVisibleDamage: false,
    },
    new Date(),
  );
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByText('Active submission');
  await press(/Next: we review your device/);
  await pass(11);
  await press('See result');
  await screen.findByRole('button', { name: 'See offer' });
}
async function openOffer(category?: DeviceCategory) {
  await openResult(category);
  await press('See offer');
  await screen.findByText('How we got this price');
}

beforeEach(async () => {
  resetMockAccounts();
  resetMockSubmissions();
  resetMockAssessments();
  resetMockOffers();
  setNextAssessment('identified');
  setNextOffer('works');
  setNextPickup('works');
  await tokenStore.save('mock-session:mock-empty');
});
afterEach(() => jest.restoreAllMocks());

describe('Offer', () => {
  test('shows the price, its parts, the dates and the advice', async () => {
    await openOffer();
    expect(screen.getByText('Our offer for your Samsung Galaxy A12')).toBeOnTheScreen();
    expect(screen.getAllByText('PKR 1,250')).toHaveLength(2);
    for (const text of ['1,900', '−220', '−310', '−120', '62/100']) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    expect(screen.getByText('The final price is confirmed at pickup.')).toBeOnTheScreen();
    expect(screen.getByText(/^Valid until \d+ \w+ \d{4}, \d+:\d\d [ap]m$/)).toBeOnTheScreen();
    expect(screen.getByText(/^Material rates updated .*, 9:00 am$/)).toBeOnTheScreen();
    expect(screen.getByText(/^This phone can be repaired/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /repair/i })).toBeNull();
    await press('Ask a question');
    expect(await findHeading('Assistant')).toBeOnTheScreen();
    expect(await screen.findByText(/^About your Samsung Galaxy A12, EV-/)).toBeOnTheScreen();
    expect(screen.queryByRole('tab', { name: 'Profile' })).toBeNull();
  });

  test('a double tap accepts once and opens scheduling, and Back goes to Home', async () => {
    const accept = jest.spyOn(offersApi, 'acceptOffer');
    await openOffer();
    const button = screen.getByRole('button', { name: 'Accept offer' });
    await act(async () => {
      button.props.onClick?.();
      button.props.onClick?.();
    });
    expect(await findHeading('Schedule pickup')).toBeOnTheScreen();
    expect(accept).toHaveBeenCalledTimes(1);
    await goBack();
    expect(screen).toHavePathname('/home');
    expect(router.canGoBack()).toBe(false);
    expect(await screen.findByText('Next: schedule your pickup')).toBeOnTheScreen();
    await press(/Next: schedule your pickup/);
    expect(await findHeading('Schedule pickup')).toBeOnTheScreen();
  });

  test('a price that does not add up is never shown', async () => {
    await openResult();
    const real = offersApi.getOffer;
    jest.spyOn(offersApi, 'getOffer').mockImplementationOnce(async (id) => {
      const result = await real(id);
      if (!result.ok || !result.data.submission.offer) return result;
      const { submission } = result.data;
      const offer = { ...result.data.submission.offer, amount: 9999 };
      return { ok: true, data: { expired: false, submission: { ...submission, offer } } };
    });
    await press('See offer');
    expect(await findHeading('Sent for manual review')).toBeOnTheScreen();
    expect(await screen.findByText(/^We could not work out a price\./)).toBeOnTheScreen();
    expect(screen.queryByText('PKR 9,999')).toBeNull();
    expect(getCreated().status).toBe('underReview');
  });

  test('missing rates open the review screen', async () => {
    await openResult();
    setNextOffer('noRates');
    await press('See offer');
    expect(await screen.findByText(/^We could not work out a price\./)).toBeOnTheScreen();
    await goBack();
    expect(screen).toHavePathname('/home');
  });

  test('a lost connection offers Try again, and a failed answer keeps the offer', async () => {
    await openResult();
    setNextOffer('noConnection');
    await press('See offer');
    expect(await findHeading('We could not connect')).toBeOnTheScreen();
    await press('Try again');
    await screen.findByText('How we got this price');
    setNextOffer('noConnection');
    await press('Accept offer');
    expect(await screen.findByText(/^We could not connect\. Check/)).toBeOnTheScreen();
    await press('Accept offer');
    expect(await findHeading('Schedule pickup')).toBeOnTheScreen();
  });
});

describe('expired', () => {
  test('hides the price and offers a new one for the same device', async () => {
    await openResult();
    setNextOffer('expired');
    await press('See offer');
    expect(await findHeading('Offer expired')).toBeOnTheScreen();
    expect(screen.queryByText(/PKR/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Accept offer' })).toBeNull();
    const { reference } = getCreated();
    await press('Get a new offer');
    expect(await screen.findByText('How we got this price')).toBeOnTheScreen();
    expect(getCreated().reference).toBe(reference);
  });

  test('an offer that expires while it is open shows the expired state on Accept', async () => {
    await openOffer();
    setNextOffer('expiresOnAccept');
    await press('Accept offer');
    expect(await findHeading('Offer expired')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/could not/)).toBeNull();
    expect(getCreated().status).toBe('submitted');
    await press('Get a new offer');
    await screen.findByText('How we got this price');
    await press('Accept offer');
    expect(await findHeading('Schedule pickup')).toBeOnTheScreen();
  });

  test('a reviewed offer that waits for an answer opens from Home', async () => {
    await tokenStore.save('mock-session:mock-several');
    await renderRouter('./app', { initialUrl: '/' });
    await screen.findByText('Infinix Hot 10');
    setNextOffer('expired');
    await press(/Infinix Hot 10/);
    await findHeading('Offer expired');
    await press('Get a new offer');
    expect(await screen.findByText('Our offer for your Infinix Hot 10')).toBeOnTheScreen();
  });
});

describe('Decline', () => {
  test('asks first, and the reason is optional', async () => {
    await openOffer('laptop');
    await press('Decline');
    expect(await findHeading('Decline this offer?')).toBeOnTheScreen();
    expect(screen.getByText(/^You keep your laptop and this offer closes/)).toBeOnTheScreen();
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    await press('Go back');
    expect(screen.queryByText('Decline this offer?')).toBeNull();
    expect(getCreated().status).toBe('submitted');
    await press('Decline');
    await press('Decline offer');
    await waitFor(() => expect(screen).toHavePathname('/home'));
    expect(getCreated()).toMatchObject({ status: 'declined', declined: { offer: 'first' } });
    expect(getCreated().declined?.reason).toBeUndefined();
    expect(await screen.findByText(/^Offer declined on/)).toBeOnTheScreen();
  });

  test('saves the chosen reason', async () => {
    await openOffer();
    await press('Decline');
    const reason = screen.getByRole('radio', { name: 'Price is too low' });
    await fireEvent.press(reason);
    await press('Decline offer');
    await waitFor(() => expect(screen).toHavePathname('/home'));
    expect(getCreated().declined?.reason).toBe('Price is too low');
  });
});

describe('changing the model while an offer is open', () => {
  async function openModels() {
    await openOffer();
    await press('Back');
    await press('Not correct? Change model');
    await screen.findByRole('radio', { name: 'Samsung Galaxy A12' });
  }

  test('asks first, and Keep offer changes nothing', async () => {
    await openModels();
    await fireEvent.press(screen.getByRole('radio', { name: 'Oppo A54' }));
    expect(await findHeading('Change the model?')).toBeOnTheScreen();
    expect(screen.getByText('This cancels your offer of PKR 1,250.')).toBeOnTheScreen();
    await press('Keep offer');
    expect(await findHeading('Choose a model')).toBeOnTheScreen();
    expect(getCreated().offer?.amount).toBe(1250);

    await fireEvent.press(await screen.findByRole('radio', { name: 'Oppo A54' }));
    await findHeading('Change the model?');
    await press('Change model');
    expect(await findHeading('Oppo A54')).toBeOnTheScreen();
    expect(getCreated().offer).toBeUndefined();
    await press('See offer');
    await screen.findByText('How we got this price');
    expect(screen.queryByText('PKR 1,250')).toBeNull();
  });

  test('manual review from the list asks too', async () => {
    const request = jest.spyOn(assessmentsApi, 'requestManualReview');
    await openModels();
    await press('Send for manual review');
    expect(await screen.findByText('This cancels your offer of PKR 1,250.')).toBeOnTheScreen();
    expect(getCreated().status).toBe('submitted');
    await press('Send for manual review');
    expect(await findHeading('Sent for manual review')).toBeOnTheScreen();
    expect(request).toHaveBeenCalledTimes(2);
    expect(getCreated().offer).toBeUndefined();
  });
});
