import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import * as assistantApi from '@/api/assistant';
import { resetMockAccounts } from '@/api/mock/accounts';
import { setNextAnswer } from '@/api/mock/options';
import { resetMockSubmissions } from '@/api/mock/submissions';
import { tokenStore } from '@/auth/tokenStore';

const galaxyId = 'mock-submission-20418';
const warning = 'This looks like a bank, card or password detail. Remove it before you send.';
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const type = (text: string) => fireEvent.changeText(screen.getByLabelText('Your question'), text);

async function openChat(id?: string, account = 'consumer') {
  await tokenStore.save(`mock-session:mock-${account}`);
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Value a device' });
  await goToChat(id);
}
async function goToChat(id?: string) {
  await act(() => router.push({ pathname: '/ask', params: id ? { id } : {} }));
  await screen.findByText('Suggested questions');
}

beforeEach(() => {
  resetMockAccounts();
  resetMockSubmissions();
  setNextAnswer('works');
});
afterEach(() => jest.restoreAllMocks());

test('answers a suggested question about the device, and removes the suggestion', async () => {
  await openChat(galaxyId);
  expect(screen.getByText('About your Samsung Galaxy A12, EV-20418')).toBeOnTheScreen();
  await press('Why was PKR 220 taken off?');
  expect(await screen.findByText(/^PKR 220 was taken off for the condition/)).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Why was PKR 220 taken off?' })).toBeNull();
  expect(screen.getByLabelText('You: Why was PKR 220 taken off?')).toBeOnTheScreen();
});

test('an unknown question gets an honest answer and a call to support', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await openChat();
  await type('Who won the match?');
  await press('Send');
  expect(await screen.findByText(/^I don’t have a reliable answer/)).toBeOnTheScreen();
  expect(screen.getByLabelText('Your question')).toHaveDisplayValue('');
  await press('Call support');
  expect(open).toHaveBeenCalledWith('tel:04200000000');
});

test.each(['PK65 TEST 0000 0000 0000 0000', '4000 0000 0000 0002', 'my password is hunter'])(
  'warns about "%s" and does not send it',
  async (text) => {
    const ask = jest.spyOn(assistantApi, 'askAssistant');
    await openChat();
    await type(text);
    await press('Send');
    expect(screen.getByText(warning)).toBeOnTheScreen();
    expect(screen.getByLabelText('Your question')).toHaveDisplayValue(text);
    expect(screen.queryByLabelText(`You: ${text}`)).toBeNull();
    expect(ask).not.toHaveBeenCalled();
    await type('When is my pickup?');
    expect(screen.queryByText(warning)).toBeNull();
  },
);

test('shows the waiting state and sends once on a double tap', async () => {
  const ask = jest.spyOn(assistantApi, 'askAssistant');
  setNextAnswer('slow');
  await openChat();
  const button = screen.getByRole('button', { name: 'What happens to the battery?' });
  await act(async () => {
    button.props.onClick?.();
    button.props.onClick?.();
  });
  expect(screen.getByText('Finding an answer')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  await act(() => jest.advanceTimersByTimeAsync(6000));
  expect(screen.getByText(/^It is taken out and handled separately/)).toBeOnTheScreen();
  expect(screen.queryByText('Finding an answer')).toBeNull();
  expect(ask).toHaveBeenCalledTimes(1);
});

test('a failed question can be tried again without typing it', async () => {
  setNextAnswer('noConnection');
  await openChat();
  await press('What happens to the battery?');
  expect(await screen.findByText('We could not get an answer.')).toBeOnTheScreen();
  await press('Try again');
  expect(await screen.findByText(/^It is taken out/)).toBeOnTheScreen();
  expect(screen.queryByText('We could not get an answer.')).toBeNull();
  expect(screen.getAllByLabelText('You: What happens to the battery?')).toHaveLength(1);
});

test('an answer that takes too long fails', async () => {
  jest.spyOn(assistantApi, 'askAssistant').mockReturnValue(new Promise(() => {}));
  await openChat();
  await press('What happens to the battery?');
  await act(() => jest.advanceTimersByTimeAsync(30_000));
  expect(screen.getByText('We could not get an answer.')).toBeOnTheScreen();
});

test('has a length limit and shows the count near it', async () => {
  await openChat();
  expect(screen.getByLabelText('Your question').props.maxLength).toBe(300);
  await type('a'.repeat(249));
  expect(screen.queryByText(/characters$/)).toBeNull();
  await type('a'.repeat(260));
  expect(screen.getByText('260 of 300 characters')).toBeOnTheScreen();
});

test('each device has its own chat, kept while logged in and cleared on log out', async () => {
  await openChat(galaxyId);
  await press('What happens to the battery?');
  await screen.findByText(/^It is taken out/);
  await act(() => router.back());
  await goToChat();
  expect(screen.queryByText(/^It is taken out/)).toBeNull();
  await act(() => router.back());
  await goToChat(galaxyId);
  expect(screen.getByText(/^It is taken out/)).toBeOnTheScreen();

  await act(() => router.navigate('/profile'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Log out' }));
  await fireEvent.press(screen.getAllByRole('button', { name: 'Log out' }).slice(-1)[0]);
  await screen.findByRole('header', { name: 'EcoValyze' });
  await press('Log in');
  await fireEvent.changeText(screen.getByLabelText('Email'), 'consumer@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'Consumer1');
  await press('Log in');
  await screen.findByRole('button', { name: 'Value a device' });
  await goToChat(galaxyId);
  expect(screen.queryByText(/^It is taken out/)).toBeNull();
});

test('a device of another user goes to Home', async () => {
  await tokenStore.save('mock-session:mock-empty');
  await renderRouter('./app', { initialUrl: '/' });
  await screen.findByRole('button', { name: 'Value a device' });
  await act(() => router.push({ pathname: '/ask', params: { id: galaxyId } }));
  await waitFor(() => expect(screen).toHavePathname('/home'));
  expect(screen.queryByText(/Galaxy A12/)).toBeNull();
});
