import { Directory, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import * as bankApi from '@/api/bankAccounts';
import { resetMockAccounts } from '@/api/mock/accounts';
import { setNextSave } from '@/api/mock/options';
import { resetMockSubmissions } from '@/api/mock/submissions';
import * as profileApi from '@/api/profile';
import { tokenStore } from '@/auth/tokenStore';

const testIban = 'PK65 TEST 0000 0000 0000 0000';
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const pressLast = (name: string) =>
  fireEvent.press(screen.getAllByRole('button', { name }).slice(-1)[0]);
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const findHeading = (name: string) => screen.findByRole('header', { name });
const getSwitch = (name: string) => screen.getByRole('switch', { name });

async function openProfile(account = 'consumer') {
  await tokenStore.save(`mock-session:mock-${account}`);
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Value a device' });
  await fireEvent.press(screen.getByRole('tab', { name: 'Profile' }));
  await findHeading('Personal details');
}

beforeEach(() => {
  resetMockAccounts();
  resetMockSubmissions();
  setNextSave('works');
});
afterEach(() => jest.restoreAllMocks());

describe('Impact', () => {
  async function openImpact(account: string) {
    await openProfile(account);
    await fireEvent.press(screen.getByRole('tab', { name: 'Impact' }));
  }

  test('labels every figure as an estimate with its unit, and explains the factors', async () => {
    await openImpact('consumer');
    expect(
      await screen.findByText('From the 4 devices you have sold. All figures are estimates.'),
    ).toBeOnTheScreen();
    for (const text of [
      'CO2 saved, estimate',
      'About 61 kg',
      'Estimated CO2 saved by device',
      '24 kg',
      'About 4,200 litres',
      'About 0.9 kg',
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    expect(screen.getAllByText('Estimate')).toHaveLength(2);
    await press('How we calculate this');
    expect(screen.getByText('12.5 kg per kg of device')).toBeOnTheScreen();
    expect(screen.getAllByText('Sample value, not from a published source.')).toHaveLength(5);
    await press('Close');
    expect(screen.queryByText('12.5 kg per kg of device')).toBeNull();
  });

  test('has an empty state without figures', async () => {
    await openImpact('empty');
    expect(await screen.findByText('No impact yet')).toBeOnTheScreen();
    expect(screen.queryByText(/^About /)).toBeNull();
  });
});

describe('Profile', () => {
  test('shows the saved details', async () => {
    await openProfile();
    for (const text of [
      '0300 0000000',
      'House 42, Block G, Johar Town',
      '18-C, Main Boulevard, Gulberg',
      'Meezan Bank, account ending 3316',
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
  });

  test('edits the name and phone, but not the email', async () => {
    await openProfile();
    await press('Edit personal details');
    await screen.findByLabelText('Full name');
    expect(screen.queryByLabelText('Email')).toBeNull();
    expect(screen.getByText('Your email cannot be changed yet.')).toBeOnTheScreen();
    await type('Full name', 'Sana Malik');
    await type('Phone number', '0311');
    await press('Save details');
    expect(screen.getByText(/short/)).toBeOnTheScreen();
    await type('Phone number', '03111111111');
    setNextSave('noConnection');
    await press('Save details');
    expect(await screen.findByText(/^We could not connect/)).toBeOnTheScreen();
    await press('Save details');
    expect(await screen.findByText('0311 1111111')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('tab', { name: 'Home' }));
    expect(await screen.findByText(/, Sana$/)).toBeOnTheScreen();
  });

  test('adds an address once on a double tap', async () => {
    const save = jest.spyOn(profileApi, 'saveAddress');
    await openProfile();
    await press('Add saved address');
    await screen.findByLabelText('Address');
    await press('Save address');
    for (const text of [
      'Enter a name for this address.',
      'Enter your address.',
      'Choose your area.',
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    await type('Name', 'Cafe');
    await type('Address', '1 Test Road');
    await press(/^Area, /);
    await fireEvent.press(screen.getByRole('radio', { name: 'DHA' }));
    await fireEvent(getSwitch('Default address'), 'valueChange', true);
    const button = screen.getByRole('button', { name: 'Save address' });
    await act(async () => {
      button.props.onClick?.();
      button.props.onClick?.();
    });
    expect(await screen.findByText('Cafe (default)')).toBeOnTheScreen();
    expect(save).toHaveBeenCalledTimes(1);
  });

  test('asks before deleting an address, and the next one becomes the default', async () => {
    await openProfile();
    await press(/^Home \(default\)/);
    await findHeading('Edit address');
    expect(getSwitch('Default address')).toBeDisabled();
    await press('Delete address');
    expect(screen.getByRole('header', { name: 'Delete this address?' })).toBeOnTheScreen();
    await press('Keep address');
    await press('Delete address');
    await pressLast('Delete address');
    expect(await screen.findByText('Office (default)')).toBeOnTheScreen();
    expect(screen.queryByText(/House 42/)).toBeNull();
  });

  test('an address that is already gone does not open as a new one', async () => {
    await openProfile();
    await act(() => router.push({ pathname: '/profile/address', params: { id: 'gone' } }));
    expect(await screen.findByText('This address was already deleted.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save address' })).toBeNull();
  });

  test('offers cannot be turned off, and pickups can', async () => {
    await openProfile();
    await press(/^Notification settings/);
    await screen.findByText('Always on, because they need your answer.');
    for (const name of ['Offers', 'Bank account changes']) {
      expect(getSwitch(name)).toBeDisabled();
      expect(getSwitch(name)).toBeChecked();
    }
    await fireEvent(getSwitch('Pickups'), 'valueChange', false);
    await waitFor(() => expect(getSwitch('Pickups')).not.toBeChecked());
    setNextSave('noConnection');
    await fireEvent(getSwitch('Payments'), 'valueChange', false);
    expect(await screen.findByText(/^We could not connect/)).toBeOnTheScreen();
    expect(getSwitch('Payments')).toBeChecked();
  });

  test('Help opens the assistant, and Back returns to Profile', async () => {
    await openProfile();
    await press(/^Help/);
    expect(await screen.findByText('042 00000000')).toBeOnTheScreen();
    await press(/^Ask the assistant/);
    await findHeading('Assistant');
    await screen.findByText('Suggested questions');
    await press('Back');
    expect(await findHeading('Profile')).toBeOnTheScreen();
  });
});

describe('Payout details', () => {
  async function fillAccount() {
    await press(/^Payout details/);
    await findHeading('Saved account');
    await type('IBAN', testIban);
    await press('Bank, Choose your bank');
    await fireEvent.press(screen.getByRole('radio', { name: 'HBL' }));
  }

  test('needs the password, then shows the new account and clears the form', async () => {
    const save = jest.spyOn(bankApi, 'saveBankAccount');
    await openProfile();
    await fillAccount();
    expect(screen.getByText('In use')).toBeOnTheScreen();
    await press('Save account');
    expect(screen.getByText('Enter your EcoValyze password.')).toBeOnTheScreen();
    expect(save).not.toHaveBeenCalled();
    await type('EcoValyze password', 'Wrong1234');
    await press('Save account');
    expect(await screen.findByText('This password is not correct.')).toBeOnTheScreen();
    expect(screen.getByLabelText('EcoValyze password')).toHaveDisplayValue('');
    expect(screen.getByLabelText('IBAN')).toHaveDisplayValue(testIban);
    await type('EcoValyze password', 'Consumer1');
    await press('Save account');
    expect(await screen.findByText('Saved')).toBeOnTheScreen();
    expect(screen.getByLabelText('IBAN ending 0000')).toBeOnTheScreen();
    expect(screen.getByLabelText('IBAN')).toHaveDisplayValue('');
    expect(screen.getByLabelText('EcoValyze password')).toHaveDisplayValue('');
  });

  test('the notification about the change opens Payout details', async () => {
    await openProfile();
    await fillAccount();
    await type('EcoValyze password', 'Consumer1');
    await press('Save account');
    await screen.findByText('Saved');
    await act(() => router.navigate('/notifications'));
    await fireEvent.press(await screen.findByRole('button', { name: /Bank account changed/ }));
    expect(await screen.findByLabelText('IBAN ending 0000')).toBeOnTheScreen();
    expect(screen).toHavePathname('/payout');
  });
});

describe('Log out', () => {
  const photos = ['ImagePicker', 'ImageManipulator'].map(
    (name) => new Directory(Paths.cache, name),
  );

  test('asks first, then clears the session and the temporary photos', async () => {
    for (const folder of photos) folder.create();
    await openProfile();
    await press('Log out');
    await press('Stay logged in');
    expect(await tokenStore.read()).not.toBeNull();
    expect(photos.every(({ exists }) => exists)).toBe(true);
    await press('Log out');
    await pressLast('Log out');
    await findHeading('EcoValyze');
    expect(await tokenStore.read()).toBeNull();
    expect(photos.some(({ exists }) => exists)).toBe(false);
  });

  test('works when the photos cannot be deleted', async () => {
    photos[0].create();
    jest.spyOn(Directory.prototype, 'delete').mockImplementation(() => {
      throw new Error('locked');
    });
    await openProfile();
    await press('Log out');
    await pressLast('Log out');
    expect(await findHeading('EcoValyze')).toBeOnTheScreen();
    expect(await tokenStore.read()).toBeNull();
  });
});
