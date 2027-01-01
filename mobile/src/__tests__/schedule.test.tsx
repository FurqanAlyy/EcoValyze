import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';

import * as bankApi from '@/api/bankAccounts';
import { findById, resetMockAccounts } from '@/api/mock/accounts';
import { resetMockAssessments } from '@/api/mock/assessments';
import { resetMockPickups } from '@/api/mock/pickups';
import { setNextPickup } from '@/api/mock/options';
import {
  addSubmission,
  findSubmissionsOf,
  resetMockSubmissions,
  saveSubmission,
} from '@/api/mock/submissions';
import * as pickupsApi from '@/api/pickups';
import { tokenStore } from '@/auth/tokenStore';

/** Test only. "TEST" is not a real bank code. */
const testIban = 'PK65TEST0000000000000000';
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const findHeading = (name: string) => screen.findByRole('header', { name });
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const radios = (group: string) => within(screen.getByLabelText(group)).getAllByRole('radio');
const pickFirst = (group: string) => fireEvent.press(radios(group)[0]);
const getCreated = () => findSubmissionsOf('mock-empty', new Date())[0];

async function openSchedule() {
  const submission = addSubmission(
    'mock-empty',
    {
      draftId: 'draft',
      device: { category: 'smartphone', brand: 'Oppo', storage: 'notSure', powersOn: 'yes' },
      photos: [{ type: 'front', image: { uri: 'file:///front.jpg' } }],
      noVisibleDamage: false,
    },
    new Date(),
  );
  const now = new Date().toISOString();
  saveSubmission({
    ...submission,
    status: 'offerAccepted',
    offer: {
      id: 'offer',
      amount: 1250,
      breakdown: {
        recoverableMaterials: 1250,
        condition: 0,
        collectionAndProcessing: 0,
        platformMargin: 0,
      },
      ratesUpdatedAt: now,
      createdAt: now,
      expiresAt: now,
      acceptedAt: now,
    },
  });
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByText('Next: schedule your pickup');
  await press(/Next: schedule your pickup/);
  await findHeading('Summary');
}

beforeEach(async () => {
  resetMockAccounts();
  resetMockSubmissions();
  resetMockAssessments();
  resetMockPickups();
  setNextPickup('works');
  await tokenStore.save('mock-session:mock-empty');
});
afterEach(() => jest.restoreAllMocks());

describe('Schedule pickup', () => {
  test('fills in the saved details, but no date or time', async () => {
    await openSchedule();
    expect(screen.getByLabelText('Address')).toHaveDisplayValue('House 42, Block G');
    expect(screen.getByRole('button', { name: 'Area, Johar Town' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Contact number')).toHaveDisplayValue('03030000000');
    for (const radio of [...radios('Date'), ...radios('Time window')]) {
      expect(radio).not.toBeChecked();
    }
    expect(screen.getByText('Choose a date and time')).toBeOnTheScreen();
    expect(screen.getByText('Meezan Bank, ending 3316')).toBeOnTheScreen();
    expect(screen.getByText('PKR 1,250')).toBeOnTheScreen();
  });

  test('shows every error on the first confirm, and clears each one', async () => {
    const account = findById('mock-empty');
    if (account) Object.assign(account, { addresses: undefined });
    const confirm = jest.spyOn(pickupsApi, 'confirmPickup');
    await openSchedule();
    await type('Contact number', '0303');
    expect(screen.queryByText(/short/)).toBeNull();
    await press('Confirm pickup');
    for (const text of [
      'Enter your address.',
      'Choose your area.',
      'This number is 7 digits short. Enter 11 digits.',
      'Choose a date.',
      'Choose a time window.',
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    await press('Area, Choose your area');
    await fireEvent.press(await screen.findByRole('radio', { name: 'DHA' }));
    expect(screen.getByRole('button', { name: 'Area, DHA' })).toBeOnTheScreen();
    expect(screen.queryByText('Choose your area.')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
  });

  test('a double tap creates one pickup, and Back never returns to the form', async () => {
    const confirm = jest.spyOn(pickupsApi, 'confirmPickup');
    await openSchedule();
    await pickFirst('Date');
    await pickFirst('Time window');
    expect(screen.queryByText('Choose a date and time')).toBeNull();
    const button = screen.getByRole('button', { name: 'Confirm pickup' });
    await act(async () => {
      button.props.onClick?.();
      button.props.onClick?.();
    });
    expect(await findHeading('Submission details')).toBeOnTheScreen();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(getCreated().pickup).toMatchObject({ area: 'Johar Town', address: 'House 42, Block G' });
    await act(() => router.back());
    expect(screen).toHavePathname('/home');
    expect(router.canGoBack()).toBe(false);
    expect(await screen.findByText('Pickup scheduled')).toBeOnTheScreen();
  });

  test('a window that fills up shows a message, refreshes, and keeps the rest', async () => {
    await openSchedule();
    await type('Address', 'House 7');
    await pickFirst('Date');
    await pickFirst('Time window');
    const taken = radios('Time window')[0].props.accessibilityLabel;
    const day = radios('Date')[0].props.accessibilityLabel;
    setNextPickup('fullWindow');
    await press('Confirm pickup');
    expect(
      await screen.findByText('That time is no longer available. Choose another one.'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Address')).toHaveDisplayValue('House 7');
    const sameDay = radios('Date')[0].props.accessibilityLabel === day;
    if (sameDay) {
      expect(radios('Time window').map((radio) => radio.props.accessibilityLabel)).not.toContain(
        taken,
      );
    } else {
      await pickFirst('Date');
    }
    for (const radio of radios('Time window')) expect(radio).not.toBeChecked();
    await pickFirst('Time window');
    expect(screen.queryByText(/no longer available/)).toBeNull();
    await press('Confirm pickup');
    expect(await findHeading('Submission details')).toBeOnTheScreen();
  });

  test('shows the times from the server, whatever the phone’s clock says', async () => {
    const real = pickupsApi.getPickupDetails;
    jest.spyOn(pickupsApi, 'getPickupDetails').mockImplementation(async (id) => {
      const result = await real(id);
      const days = [{ date: '2020-02-04', windows: ['5–7 pm' as const] }];
      return result.ok ? { ok: true, data: { ...result.data, days } } : result;
    });
    await openSchedule();
    expect(radios('Date')).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'Tue 4 Feb' })).toBeOnTheScreen();
    expect(radios('Time window')).toHaveLength(1);
  });

  test('no times at all', async () => {
    const real = pickupsApi.getPickupDetails;
    jest.spyOn(pickupsApi, 'getPickupDetails').mockImplementation(async (id) => {
      const result = await real(id);
      return result.ok ? { ok: true, data: { ...result.data, days: [] } } : result;
    });
    await openSchedule();
    expect(
      screen.getByText('No pickup times are available. Try again later.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Confirm pickup' })).toBeDisabled();
  });

  test('a lost connection keeps the form', async () => {
    await openSchedule();
    await pickFirst('Date');
    await pickFirst('Time window');
    setNextPickup('noConnection');
    await press('Confirm pickup');
    expect(await screen.findByText(/^We could not connect/)).toBeOnTheScreen();
    expect(radios('Date')[0]).toBeChecked();
    await press('Confirm pickup');
    expect(await findHeading('Submission details')).toBeOnTheScreen();
  });
});

describe('Bank account', () => {
  test('Confirm is locked until an account is saved, and the IBAN is never kept', async () => {
    setNextPickup('noBankAccount');
    const logs = (['log', 'info', 'warn', 'error'] as const).map((name) =>
      jest.spyOn(console, name),
    );
    const save = jest.spyOn(bankApi, 'saveBankAccount');
    await openSchedule();
    jest.mocked(SecureStore.setItemAsync).mockClear();
    expect(screen.getByRole('button', { name: 'Confirm pickup' })).toBeDisabled();
    expect(screen.getByText(/^Add a bank account so we can pay you/)).toBeOnTheScreen();

    await press('Add bank account');
    expect(screen.getByLabelText('Account title')).toHaveDisplayValue('Hira Aslam');
    await type('IBAN', 'PK65 TEST');
    expect(screen.queryByText(/short/)).toBeNull();
    await press('Save account');
    expect(screen.getByText('This IBAN is 16 characters short. It should have 24.')).toBeOnTheScreen();
    expect(screen.getByText('Choose your bank.')).toBeOnTheScreen();
    await type('IBAN', testIban);
    expect(screen.getByLabelText('IBAN')).toHaveDisplayValue('PK65 TEST 0000 0000 0000 0000');
    expect(screen.getByText('The IBAN format is valid.')).toBeOnTheScreen();
    await press('Bank, Choose your bank');
    await fireEvent.press(screen.getByRole('radio', { name: 'HBL' }));
    expect(screen.getByLabelText('IBAN')).toHaveDisplayValue('PK65 TEST 0000 0000 0000 0000');
    await press('Save account');

    expect(await screen.findByText('HBL, ending 0000')).toBeOnTheScreen();
    expect(save).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Confirm pickup' })).toBeEnabled();
    expect(screen.queryByText(/PK65|TEST ?0000/)).toBeNull();
    expect(screen.queryByDisplayValue(/PK65|TEST ?0000/)).toBeNull();
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(JSON.stringify(logs.map((log) => log.mock.calls))).not.toMatch(/PK65|TEST ?0000/);
    await press('Change bank account');
    expect(screen.getByLabelText('IBAN')).toHaveDisplayValue('');
  });

  test('closing the sheet forgets the typed IBAN, and a failed save keeps it', async () => {
    await openSchedule();
    await press('Change bank account');
    await type('IBAN', testIban);
    await press('Close bank account');
    await press('Change bank account');
    expect(screen.getByLabelText('IBAN')).toHaveDisplayValue('');
    await type('IBAN', testIban);
    await press('Bank, Choose your bank');
    await fireEvent.press(screen.getByRole('radio', { name: 'UBL' }));
    await press('Save account');
    expect(screen.getByText('Enter your EcoValyze password.')).toBeOnTheScreen();
    await type('EcoValyze password', 'Consumer1');
    setNextPickup('noConnection');
    await press('Save account');
    expect(await screen.findByText(/^We could not connect/)).toBeOnTheScreen();
    await press('Save account');
    expect(await screen.findByText('UBL, ending 0000')).toBeOnTheScreen();
  });

  test('an account that is gone when confirming locks Confirm again', async () => {
    await openSchedule();
    await pickFirst('Date');
    await pickFirst('Time window');
    const account = findById('mock-empty');
    if (account) account.bankAccount = undefined;
    await press('Confirm pickup');
    expect(await screen.findByText(/^Add a bank account so we can pay you/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Confirm pickup' })).toBeDisabled();
  });
});
