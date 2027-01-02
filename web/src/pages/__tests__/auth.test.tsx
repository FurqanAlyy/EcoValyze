import { act, screen, waitFor } from '@testing-library/react';

import { getReturnAddress } from '@/auth/access';
import type { User } from '@/types/auth';

import { changeInOtherTab, logInAs, openApp, openAs, people, samplePassword } from '../../../test/app';
import { readSaved, setSaved } from '../../../test/storage';

jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

const wrongDetails = 'The email or password is not correct.';
const logInPage = () => screen.findByRole('heading', { name: 'Log in' });

describe('log in', () => {
  test.each([
    ['admin', people.admin, 'Overview', '/admin/overview'],
    ['approved recycler', people.approved, 'Auctions', '/recycler/auctions'],
    ['pending recycler', people.pending, 'Verification status', '/recycler/verification'],
    ['rejected recycler', people.rejected, 'Verification status', '/recycler/verification'],
  ])('%s goes to the right page', async (_type, email, title, address) => {
    const { getAddress } = await openAs(email);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeVisible();
    expect(getAddress()).toBe(address);
  });

  test.each([
    ['suspended', people.suspended, /This account is suspended\. Call support/],
    ['agent', people.agent, /mobile app/],
    ['consumer', people.consumer, /mobile app/],
  ])('%s is told why, only after the right password', async (_type, email, message) => {
    const { user, getAddress } = openApp('/login');
    await logInAs(user, email, 'Wrong1234');
    expect(await screen.findByRole('alert')).toHaveTextContent(wrongDetails);
    await logInAs(user, email);
    expect(await screen.findByText(message)).toBeVisible();
    expect(getAddress()).toBe('/login');
    expect(readSaved().sessions).toEqual([]);
  });

  test('an unknown email gets the same message', async () => {
    const { user } = openApp('/login');
    await logInAs(user, 'nobody@example.com');
    expect(await screen.findByRole('alert')).toHaveTextContent(wrongDetails);
  });

  test('says when there is no connection', async () => {
    const { user } = openApp('/login');
    await logInAs(user, 'offline@example.com');
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not connect.');
  });

  test('checks the fields on the first submit, then while they are corrected', async () => {
    const { user } = openApp('/login');
    const email = await screen.findByLabelText('Email');
    await user.type(email, 'hina');
    expect(screen.queryByRole('alert')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(email).toHaveAccessibleDescription('Enter an email like name@example.com.');
    expect(email).toHaveFocus();
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.');
    await user.type(email, '@example.com');
    expect(email).toBeValid();
  });

  test('no readable password is saved', async () => {
    await openAs(people.admin);
    expect(JSON.stringify([readSaved(), { ...sessionStorage }])).not.toContain(samplePassword);
  });
});

describe('protected pages', () => {
  test('return to the page that was asked for after logging in', async () => {
    const { user, getAddress } = openApp('/admin/lots?tab=sealed');
    await logInPage();
    expect(getAddress()).toBe('/login?next=%2Fadmin%2Flots%3Ftab%3Dsealed');
    await logInAs(user, people.admin);
    await waitFor(() => expect(getAddress()).toBe('/admin/lots?tab=sealed'));
  });

  test('a page of the other role is not opened', async () => {
    const { user, router, getAddress } = openApp('/admin/lots');
    await logInAs(user, people.approved);
    await waitFor(() => expect(getAddress()).toBe('/recycler/auctions'));
    await act(() => router.navigate('/admin/payouts'));
    await waitFor(() => expect(getAddress()).toBe('/recycler/auctions'));
  });

  test('a company that is not approved has no purchases', async () => {
    const { router, getAddress } = await openAs(people.pending);
    await act(() => router.navigate('/recycler/purchases'));
    await waitFor(() => expect(getAddress()).toBe('/recycler/verification'));
    expect(screen.queryByRole('link', { name: 'Purchases' })).toBeNull();
  });

  const admin: User = { id: '1', fullName: 'A', email: 'a@b.c', role: 'admin' };
  test.each([
    [null, '/admin/overview'],
    ['/admin/rates?q=1', '/admin/rates?q=1'],
    ['https://evil.example/admin/rates', '/admin/overview'],
    ['//evil.example/admin/rates', '/admin/overview'],
    ['/\\evil.example/admin/rates', '/admin/overview'],
    ['/\t/evil.example/admin/rates', '/admin/overview'],
    ['javascript:alert(1)', '/admin/overview'],
    ['/recycler/auctions', '/admin/overview'],
    ['/admin/../recycler/auctions', '/admin/overview'],
    ['/administrator', '/admin/overview'],
    ['/login?next=/login', '/admin/overview'],
  ])('the return address %j becomes %s', (next, expected) => {
    expect(getReturnAddress(next, admin)).toBe(expected);
  });

  test('a refresh keeps the user logged in', async () => {
    const { unmount } = await openAs(people.admin);
    unmount();
    const { getAddress } = openApp('/admin/rates');
    expect(await screen.findByRole('heading', { name: 'Rates' })).toBeVisible();
    expect(getAddress()).toBe('/admin/rates');
  });

  test('another tab has its own session', async () => {
    const { unmount } = await openAs(people.admin);
    unmount();
    // A new tab shares the database, but not session storage.
    sessionStorage.clear();
    await openAs(people.approved);
    expect(readSaved().sessions).toHaveLength(2);
  });

  test('log out ends the session, and Back shows no protected page', async () => {
    const { user, router, getAddress } = await openAs(people.admin);
    await user.click(await screen.findByRole('link', { name: 'Rates' }));
    const token = Object.values({ ...sessionStorage })[0] as string;
    await user.click(screen.getByRole('button', { name: /^Account menu/ }));
    await user.click(screen.getByRole('button', { name: 'Log out' }));
    await logInPage();
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(getAddress()).toBe('/login');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(readSaved().sessions).toEqual([]);
    await act(() => router.navigate(-1));
    await logInPage();
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
    // An old token does not work either.
    sessionStorage.setItem('ecovalyze.session', token);
    changeInOtherTab(() => undefined);
    expect(await screen.findByText('You were logged out. Log in again.')).toBeVisible();
  });

  test('a suspension in another tab logs the user out', async () => {
    await openAs(people.approved);
    await screen.findByRole('heading', { name: 'Auctions' });
    changeInOtherTab(({ accounts }) => {
      accounts.find(({ email }) => email === people.approved)!.suspension = {
        adminId: 'EV-S003',
        adminName: 'Hina Tariq',
        at: new Date().toISOString(),
        reason: 'They asked us to close it.',
      };
    });
    expect(await screen.findByText('You were logged out. Log in again.')).toBeVisible();
  });

  test('damaged saved data is replaced', async () => {
    setSaved({ accounts: 'damaged' });
    await openAs(people.admin);
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeVisible();
  });

  test('unknown pages are not found', async () => {
    openApp('/dev/data');
    expect(await screen.findByText('Check the address and try again.')).toBeVisible();
  });
});

describe('password reset', () => {
  async function requestLink(email: string) {
    const app = openApp('/login');
    await app.user.click(await screen.findByRole('link', { name: 'Forgot password?' }));
    await app.user.type(screen.getByLabelText('Email'), email);
    await app.user.click(screen.getByRole('button', { name: 'Send reset link' }));
    return app;
  }

  test.each([people.approved, 'nobody@example.com'])(
    'shows the same message for %s',
    async (email) => {
      await requestLink(email);
      expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeVisible();
      expect(screen.getByText(/has an account, a reset link/)).toHaveTextContent(
        `If ${email} has an account, a reset link is on its way. It works for 30 minutes.`,
      );
      expect(screen.getByText(/^Send again in [01]:\d\d$/)).toBeVisible();
    },
  );

  test('the link sets a new password once, and ends the open sessions', async () => {
    const first = await openAs(people.approved);
    first.unmount();
    sessionStorage.clear();
    const { unmount } = await requestLink(people.approved);
    await screen.findByText(/reset link is on its way/);
    unmount();
    const address = `/reset-password/${readSaved().resets[0]?.token}`;

    const { user, router } = openApp(address);
    await user.type(await screen.findByLabelText('New password'), 'short');
    await user.type(screen.getByLabelText('Confirm new password'), 'other');
    await user.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(screen.getByText('Use a password that meets all three rules.')).toBeVisible();
    expect(screen.getByText('The passwords do not match.')).toBeVisible();
    for (const label of ['New password', 'Confirm new password']) {
      await user.clear(screen.getByLabelText(label));
      await user.type(screen.getByLabelText(label), 'Chenab2027');
    }
    await user.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(await screen.findByText('Password changed')).toBeVisible();
    expect(readSaved().sessions).toEqual([]);

    await user.click(screen.getByRole('link', { name: 'Log in' }));
    await logInAs(user, people.approved);
    expect(await screen.findByRole('alert')).toHaveTextContent(wrongDetails);
    await logInAs(user, people.approved, 'Chenab2027');
    expect(await screen.findByRole('heading', { name: 'Auctions' })).toBeVisible();

    await act(() => router.navigate(address));
    expect(await screen.findByText('This link has expired')).toBeVisible();
  });

  test('a link stops working after 30 minutes, also while the form is open', async () => {
    const { unmount } = await requestLink(people.admin);
    await screen.findByText(/reset link is on its way/);
    unmount();
    const { user } = openApp(`/reset-password/${readSaved().resets[0]?.token}`);
    await user.type(await screen.findByLabelText('New password'), 'Ravi2027x');
    await user.type(screen.getByLabelText('Confirm new password'), 'Ravi2027x');
    // As if 30 minutes passed.
    changeInOtherTab(({ resets }) => resets.forEach((reset) => (reset.expiresAt -= 30 * 60 * 1000)));
    await user.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(await screen.findByText('This link has expired')).toBeVisible();
  });

  test('an unknown link has expired', async () => {
    openApp('/reset-password/unknown');
    expect(await screen.findByText('This link has expired')).toBeVisible();
  });
});
